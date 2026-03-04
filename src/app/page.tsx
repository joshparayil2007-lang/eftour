import { Button } from '@/components/ui/button';
import {
  ArrowRight,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { PlaceHolderImages } from '@/lib/placeholder-images';

export default function Home() {
  const heroImage = PlaceHolderImages.find((p) => p.id === 'hero');

  return (
    <>
      <section className="relative w-full h-[70vh] md:h-[80vh]">
        {heroImage && (
          <Image
            src={heroImage.imageUrl}
            alt={heroImage.description}
            fill
            className="object-cover"
            data-ai-hint={heroImage.imageHint}
            priority
          />
        )}
        <div className="absolute inset-0 bg-background/70" />
        <div className="relative z-10 flex flex-col items-center justify-center h-full text-center text-foreground px-4">
          <h1 className="text-4xl md:text-6xl font-bold font-headline tracking-tight bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent pb-2">
            eBracket
          </h1>
          <p className="mt-4 text-lg md:text-xl max-w-2xl text-foreground/80">
            The ultimate platform for managing your eFootball tournaments.
            Create, compete, and conquer.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-4">
            <Button asChild size="lg" className="font-semibold">
              <Link href="/dashboard">
                Get Started <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="font-semibold border-2 border-primary/50 hover:bg-primary/10">
              <Link href="/login">Log In</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
