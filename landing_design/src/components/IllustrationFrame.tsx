import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';

interface IllustrationFrameProps {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
}

export const IllustrationFrame: React.FC<IllustrationFrameProps> = ({
  src,
  alt,
  caption,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`rounded-3xl bg-[#F5F3FF]/60 border border-[#E9E4FF] p-8 flex flex-col items-center justify-center text-center gap-3 ${className}`}
      >
        <span className="w-12 h-12 rounded-2xl bg-white text-[#6366F1] flex items-center justify-center shadow-xs">
          <Sparkles className="w-6 h-6" />
        </span>
        <p className="text-sm font-semibold text-[#1E1B4B]">{alt}</p>
      </div>
    );
  }

  return (
    <figure className={`overflow-hidden rounded-3xl bg-white border border-slate-100 ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
      {caption && (
        <figcaption className="px-4 py-2.5 text-xs text-center text-[#475569] bg-white border-t border-slate-100">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};
