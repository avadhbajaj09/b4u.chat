import Image from 'next/image';

type FeatureIllustrationProps = {
  image: { src: string; alt: string };
  sizes: string;
};

export function FeatureIllustration({ image, sizes }: FeatureIllustrationProps) {
  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-violet-100 bg-[#F8F5FF]">
      <Image
        src={image.src}
        alt={image.alt}
        width={1600}
        height={1200}
        sizes={sizes}
        className="aspect-[4/3] h-auto w-full object-contain transition-transform duration-300 motion-safe:group-hover:scale-[1.02]"
      />
    </div>
  );
}
