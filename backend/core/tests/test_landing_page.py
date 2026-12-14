from decimal import Decimal
from django.test import TestCase
from django.utils import timezone
from core.models import (
    Organisation,
    School,
    User,
    LandingHeroSlide,
    LandingCoreFeature,
    LandingFAQ,
    LandingPlan,
    LandingSiteSetting,
    LandingContactMessage,
    Plan,
    PlanFeature,
    FeatureCatalog,
    PlatformBillingSettings,
)
from core.services.landing_cms import seed_default_landing_content, get_public_landing_data


class LandingPageCmsTests(TestCase):
    def setUp(self):
        # Platform Owner
        self.owner_org = Organisation.objects.create(name='Optimus HQ', code='optimus-hq')
        self.owner = User.objects.create_user(
            username='platform_owner',
            password='Password123!',
            role='owner',
            organisation=self.owner_org,
        )

        # School Admin and Teacher
        self.school_org = Organisation.objects.create(name='Test Org', code='test-org')
        self.school = School.objects.create(name='Test School', code='ts1', organisation=self.school_org)
        self.school_admin = User.objects.create_user(
            username='school_admin',
            password='Password123!',
            role='school_admin',
            organisation=self.school_org,
            school=self.school,
        )
        self.teacher = User.objects.create_user(
            username='teacher_jane',
            password='Password123!',
            role='teacher',
            organisation=self.school_org,
            school=self.school,
        )

    def test_public_landing_data_returns_active_only(self):
        """Public endpoint returns only active features, slides, faqs and plans."""
        # Active slide
        LandingHeroSlide.objects.create(
            title='Active Slide',
            subtitle='Welcome to Optimus',
            is_active=True,
            sort_order=1,
        )
        # Inactive slide
        LandingHeroSlide.objects.create(
            title='Hidden Slide',
            subtitle='Should not appear',
            is_active=False,
            sort_order=2,
        )

        # Active & inactive core feature
        LandingCoreFeature.objects.create(
            title='Active Feature',
            description='Shows in list',
            icon_key='academic',
            is_active=True,
            sort_order=1,
        )
        LandingCoreFeature.objects.create(
            title='Archived Feature',
            description='Archived',
            icon_key='class',
            is_active=False,
            sort_order=2,
        )

        # Active & inactive FAQ
        LandingFAQ.objects.create(
            question='Active Q',
            answer='Active A',
            is_active=True,
            sort_order=1,
        )
        LandingFAQ.objects.create(
            question='Draft Q',
            answer='Draft A',
            is_active=False,
            sort_order=2,
        )

        # Active & inactive Plan
        LandingPlan.objects.create(
            name='Active Plan',
            slug='active-plan',
            price_usd_per_student=Decimal('3.60'),
            is_active=True,
            sort_order=1,
        )
        LandingPlan.objects.create(
            name='Retired Plan',
            slug='retired-plan',
            price_usd_per_student=Decimal('1.00'),
            is_active=False,
            sort_order=2,
        )

        res = self.client.get('/api/v1/public/landing/')
        self.assertEqual(res.status_code, 200)
        data = res.json()

        slide_titles = [s['title'] for s in data['hero_slides']]
        self.assertIn('Active Slide', slide_titles)
        self.assertNotIn('Hidden Slide', slide_titles)

        feature_titles = [f['title'] for f in data['core_features']]
        self.assertIn('Active Feature', feature_titles)
        self.assertNotIn('Archived Feature', feature_titles)

        faq_questions = [q['question'] for q in data['faqs']]
        self.assertIn('Active Q', faq_questions)
        self.assertNotIn('Draft Q', faq_questions)

        plan_slugs = [p['slug'] for p in data['plans']]
        self.assertIn('active-plan', plan_slugs)
        self.assertNotIn('retired-plan', plan_slugs)

    def test_public_landing_data_localization_en_and_ur(self):
        """Locale toggle returns English or Urdu strings and is_rtl flag."""
        LandingCoreFeature.objects.create(
            title='Academic Intelligence',
            title_ur='تعلیمی ذہانت',
            description='Detailed marks and metrics',
            description_ur='تفصیلی نمبر اور امتحانی تجزیات',
            icon_key='academic',
            is_active=True,
            sort_order=1,
        )

        # English
        res_en = self.client.get('/api/v1/public/landing/?locale=en')
        self.assertEqual(res_en.status_code, 200)
        data_en = res_en.json()
        self.assertFalse(data_en['is_rtl'])
        self.assertEqual(data_en['core_features'][0]['title'], 'Academic Intelligence')

        # Urdu
        res_ur = self.client.get('/api/v1/public/landing/?locale=ur')
        self.assertEqual(res_ur.status_code, 200)
        data_ur = res_ur.json()
        self.assertTrue(data_ur['is_rtl'])
        self.assertEqual(data_ur['core_features'][0]['title'], 'تعلیمی ذہانت')

    def test_contact_form_submission_and_validation(self):
        """Submitting contact form saves inquiry with phone as text and validates fields."""
        payload = {
            'name': 'Principal Ahmed',
            'email': 'ahmed@oxford-lahore.edu.pk',
            'phone': '+92 (042) 3578-9900',  # Stored as text string, not integer
            'company': 'Oxford Grammar Lahore',
            'subject': 'Enterprise Campus Inquiries',
            'message': 'We would like to pilot Optimus Orien for 1,200 students across 3 campuses.',
        }

        res = self.client.post('/api/v1/public/contact/', data=payload, content_type='application/json')
        self.assertEqual(res.status_code, 201)
        self.assertTrue(res.json()['success'])

        inquiry = LandingContactMessage.objects.filter(email='ahmed@oxford-lahore.edu.pk').first()
        self.assertIsNotNone(inquiry)
        self.assertEqual(inquiry.name, 'Principal Ahmed')
        self.assertEqual(inquiry.phone, '+92 (042) 3578-9900')
        self.assertEqual(inquiry.status, 'new')

        # Validation: missing name or invalid email returns 400
        res_bad = self.client.post(
            '/api/v1/public/contact/',
            data={'name': '', 'email': 'not-an-email', 'message': 'Hi'},
            content_type='application/json',
        )
        self.assertEqual(res_bad.status_code, 400)

    def test_contact_form_honeypot(self):
        """Bots filling in the hidden 'website' field are absorbed silently without creating inquiries."""
        payload = {
            'name': 'Spam Bot 3000',
            'email': 'spambot@marketing-crawler.xyz',
            'message': 'Buy backlinks today!',
            'website': 'https://spam-link.xyz',  # Honeypot triggered
        }

        initial_count = LandingContactMessage.objects.count()
        res = self.client.post('/api/v1/public/contact/', data=payload, content_type='application/json')
        # Returns 201 / success message so bot believes form was sent, but no record is stored
        self.assertIn(res.status_code, [200, 201])
        self.assertEqual(LandingContactMessage.objects.count(), initial_count)

    def test_contact_form_rate_limiting(self):
        """Exceeding 5 contact form submissions in one hour from the same IP is blocked."""
        payload = {
            'name': 'Test Submitter',
            'email': 'rate-tester@test.com',
            'message': 'Hello inquiry message',
        }

        # First 5 submissions succeed
        for _ in range(5):
            res = self.client.post(
                '/api/v1/public/contact/',
                data=payload,
                content_type='application/json',
                REMOTE_ADDR='198.51.100.42',
            )
            self.assertEqual(res.status_code, 201)

        # 6th submission from the same IP gets blocked by rate limiter
        res_limit = self.client.post(
            '/api/v1/public/contact/',
            data=payload,
            content_type='application/json',
            REMOTE_ADDR='198.51.100.42',
        )
        self.assertEqual(res_limit.status_code, 400)
        self.assertIn('Too many inquiries', str(res_limit.content))

    def test_platform_admin_write_permissions(self):
        """Only platform owner can write to platform CMS tables; non-owners get 403 Forbidden."""
        feature_payload = {
            'title': 'New Feature by Admin',
            'description': 'Description',
            'icon_key': 'class',
        }

        # 1. Anonymous user cannot write
        res_anon = self.client.post(
            '/api/v1/platform-admin/landing/features/',
            data=feature_payload,
            content_type='application/json',
        )
        self.assertIn(res_anon.status_code, [401, 403])

        # 2. Teacher cannot write (403)
        self.client.force_login(self.teacher)
        res_teacher = self.client.post(
            '/api/v1/platform-admin/landing/features/',
            data=feature_payload,
            content_type='application/json',
        )
        self.assertEqual(res_teacher.status_code, 403)

        # 3. School Admin cannot write (403)
        self.client.force_login(self.school_admin)
        res_school_admin = self.client.post(
            '/api/v1/platform-admin/landing/features/',
            data=feature_payload,
            content_type='application/json',
        )
        self.assertEqual(res_school_admin.status_code, 403)

        # 4. Platform Owner can write (201)
        self.client.force_login(self.owner)
        res_owner = self.client.post(
            '/api/v1/platform-admin/landing/features/',
            data=feature_payload,
            content_type='application/json',
        )
        self.assertEqual(res_owner.status_code, 201)
        self.assertTrue(LandingCoreFeature.objects.filter(title='New Feature by Admin').exists())

    def test_unscoped_platform_models_coverage_and_documentation(self):
        """
        RLS Coverage Audit:
        The following 6 models are platform-level content models and are intentionally
        UNSCOPED (no school_id foreign key):
        1. LandingHeroSlide: Public marketing slides across the entire SaaS platform.
        2. LandingCoreFeature: 6 core capability definitions across the entire SaaS platform.
        3. LandingFAQ: General platform frequently asked questions.
        4. LandingPlan: Subscription plans and pricing for the entire SaaS platform.
        5. LandingSiteSetting: Global site titles, contact emails, and wordmarks.
        6. LandingContactMessage: Inquiries received by platform landlord/owner before tenant registration.
        """
        unscoped_models = [
            LandingHeroSlide,
            LandingCoreFeature,
            LandingFAQ,
            LandingPlan,
            LandingSiteSetting,
            LandingContactMessage,
            Plan,
            PlanFeature,
            FeatureCatalog,
            PlatformBillingSettings,
        ]

        for model in unscoped_models:
            field_names = [f.name for f in model._meta.get_fields()]
            # Ensure none of these models mistakenly introduce a tenant school_id requirement
            self.assertNotIn(
                'school',
                field_names,
                f"Platform model {model.__name__} must be unscoped and not contain a school FK",
            )

    def test_platform_admin_landing_colors_and_plan_price_sync(self):
        """Platform admin can update landing page colors and plan prices, reflected on public landing."""
        self.client.force_login(self.owner)

        # 1. Update landing theme colors
        res_colors = self.client.put(
            '/api/v1/platform-admin/landing/settings/',
            data={
                'landing_primary_color': '#12AB34',
                'landing_secondary_color': '#0F172A',
                'landing_bg_color': '#F8FAFC',
                'landing_text_color': '#111827',
                'independent_landing_primary_color': '#7048EE',
                'independent_landing_secondary_color': '#20A9E0',
            },
            content_type='application/json',
        )
        self.assertEqual(res_colors.status_code, 200)
        self.assertIn('no-store', res_colors.headers.get('Cache-Control', ''))
        self.assertEqual(res_colors.json()['settings']['landing_primary_color'], '#12AB34')
        self.assertEqual(res_colors.json()['settings']['independent_landing_primary_color'], '#7048EE')

        # Public landing reflects updated colors without HTTP caching
        res_pub = self.client.get('/api/v1/public/landing/?locale=en')
        self.assertEqual(res_pub.status_code, 200)
        self.assertIn('no-store', res_pub.headers.get('Cache-Control', ''))
        self.assertEqual(res_pub.json()['settings']['landing_primary_color'], '#12AB34')
        self.assertEqual(res_pub.json()['settings']['landing_bg_color'], '#F8FAFC')
        self.assertEqual(res_pub.json()['settings']['independent_landing_primary_color'], '#7048EE')
        self.assertEqual(res_pub.json()['settings']['independent_landing_secondary_color'], '#20A9E0')

        # 2. Create/ensure Plan & LandingPlan exist and update price via platform-admin/billing/plans/<id>/
        plan, _ = Plan.objects.get_or_create(
            code='standard',
            defaults={
                'name': 'Standard',
                'price_usd_per_student': '3.60',
                'price_pkr_per_student': '499.00',
            },
        )
        LandingPlan.objects.get_or_create(
            slug='standard',
            defaults={
                'name': 'Standard',
                'price_usd_per_student': '3.60',
                'price_pkr_per_student': '499.00',
            },
        )
        res_plan = self.client.put(
            f'/api/v1/platform-admin/billing/plans/{plan.id}/',
            data={
                'name': 'Standard',
                'price_usd_per_student': '4.50',
                'price_pkr_per_student': '750.00',
            },
            content_type='application/json',
        )
        self.assertEqual(res_plan.status_code, 200)

        landing_plan = LandingPlan.objects.get(slug='standard')
        self.assertEqual(str(landing_plan.price_usd_per_student), '4.50')
        self.assertEqual(str(landing_plan.price_pkr_per_student), '750.00')

    def test_plan_card_colors_and_independent_plan_prices(self):
        self.client.force_login(self.owner)

        res = self.client.put(
            '/api/v1/platform-admin/landing/settings/',
            data={
                'landing_std_card_text_color': '#112233',
                'landing_std_btn_text_color': '#FFFFFF',
                'landing_prem_card_text_color': '#223344',
                'landing_prem_btn_text_color': '#0F172A',
                'independent_basic_card_text_color': '#334455',
                'independent_basic_btn_color': '#445566',
                'independent_basic_btn_text_color': '#FAFAFA',
                'independent_prem_card_text_color': '#556677',
                'independent_prem_btn_color': '#667788',
                'independent_prem_btn_text_color': '#FEFEFE',
                'independent_basic_price_pkr': '450',
                'independent_basic_price_usd': '1.60',
                'independent_premium_price_pkr': '799',
                'independent_premium_price_usd': '2.85',
            },
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 200)
        settings_payload = res.json()['settings']
        self.assertEqual(settings_payload['landing_std_card_text_color'], '#112233')
        self.assertEqual(settings_payload['independent_prem_btn_color'], '#667788')
        self.assertEqual(settings_payload['independent_basic_price_pkr'], '450')
        self.assertEqual(settings_payload['independent_premium_price_usd'], '2.85')

        res_pub = self.client.get('/api/v1/public/landing/?locale=en')
        self.assertEqual(res_pub.status_code, 200)
        pub_settings = res_pub.json()['settings']
        self.assertEqual(pub_settings['landing_prem_btn_text_color'], '#0F172A')
        self.assertEqual(pub_settings['independent_basic_btn_text_color'], '#FAFAFA')
        self.assertEqual(pub_settings['independent_basic_price_usd'], '1.60')
        self.assertEqual(pub_settings['independent_premium_price_pkr'], '799')

        # Reject invalid/negative independent plan price
        res_bad = self.client.put(
            '/api/v1/platform-admin/landing/settings/',
            data={'independent_basic_price_pkr': '-10'},
            content_type='application/json',
        )
        self.assertEqual(res_bad.status_code, 400)
