from django.db import migrations


def seed_communication_network_features(apps, schema_editor):
    Plan = apps.get_model('core', 'Plan')
    FeatureCatalog = apps.get_model('core', 'FeatureCatalog')
    PlanFeature = apps.get_model('core', 'PlanFeature')

    comm_net_features = [
        (
            'communication_network',
            'Communication & Networking Suite',
            'کمیونیکیشن اور نیٹ ورکنگ سوئٹ',
            'Full access to community networking, encrypted direct messaging, Q&A discussions, online quizzes, and achievements.',
            'کمیونٹی نیٹ ورکنگ، براہِ راست پیغام رسانی، سوال و جواب، آن لائن کوئز اور اعزازات تک مکمل رسائی۔',
            'operations',
            'available',
            False,
            47,
        ),
        (
            'leaderboard',
            'Global & Campus Leaderboards',
            'عالمی اور کیمپس لیڈر بورڈ',
            'Verified institutional, principal, teacher, and student achievement leaderboards across campuses and regions.',
            'تصدیق شدہ اداروں، پرنسپلز، اساتذہ اور طلباء کے لیڈر بورڈز۔',
            'analytics',
            'available',
            False,
            48,
        ),
        (
            'community',
            'Educational Network & Community Directory',
            'تعلیمی نیٹ ورک اور کمیونٹی ڈائریکٹری',
            'Verified educator directory, institutional connections, and cross-campus professional networking.',
            'تصدیق شدہ تعلیمی نیٹ ورک، اساتذہ اور اداروں کی کمیونٹی ڈائریکٹری۔',
            'operations',
            'available',
            False,
            49,
        ),
        (
            'inbox_chat',
            'Encrypted Direct Inbox & Messaging',
            'انکرپٹڈ ڈائریکٹ ان باکس چیٹ',
            'Direct real-time encrypted messaging between connected educators, principals, students, and parents.',
            'اساتذہ، پرنسپلز، طلباء اور والدین کے درمیان محفوظ براہِ راست پیغام رسانی۔',
            'operations',
            'available',
            False,
            50,
        ),
        (
            'qa_discussions',
            'Academic Q&A Discussion Forums',
            'تعلیمی سوال و جواب فورمز',
            'Campus, organisation-wide, and global academic Q&A discussions with accepted solutions and helpful votes.',
            'کیمپس، تنظیم اور عالمی سطح کے تعلیمی سوال و جواب فورمز۔',
            'academics',
            'available',
            False,
            51,
        ),
        (
            'online_assessments',
            'Online Assessments & Quiz Competitions',
            'آن لائن امتحانات اور کوئز مقابلے',
            'Live timed quiz competitions, join-by-code contests, peer rankings, and instant results.',
            'آن لائن کوئز مقابلے، کوڈ کے ذریعے شمولیت اور فوری نتائج۔',
            'academics',
            'available',
            False,
            52,
        ),
        (
            'achievements_badges',
            'Achievements, Badges & Recognition',
            'اعزازات اور بیجز',
            'Institutional and student achievement awards, merit badges, and recognition records.',
            'ادارہ جاتی اور طلباء کے اعزازات و بیجز۔',
            'academics',
            'available',
            False,
            53,
        ),
    ]

    for key, name, name_ur, desc, desc_ur, cat, status, is_prem, order in comm_net_features:
        FeatureCatalog.objects.update_or_create(
            key=key,
            defaults={
                'name': name,
                'name_ur': name_ur,
                'description': desc,
                'description_ur': desc_ur,
                'category': cat,
                'status': status,
                'is_premium_only': is_prem,
                'display_order': order,
            },
        )

    plans = list(Plan.objects.filter(code__in=['standard', 'premium']))
    all_keys = [row[0] for row in comm_net_features] + ['communication_limited', 'communication_full']
    for plan_obj in plans:
        for k in all_keys:
            PlanFeature.objects.update_or_create(
                plan=plan_obj,
                feature_key=k,
                defaults={'is_included': True},
            )


def reverse_seed(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0055_paddle_payment_transactions'),
    ]

    operations = [
        migrations.RunPython(seed_communication_network_features, reverse_code=reverse_seed),
    ]
