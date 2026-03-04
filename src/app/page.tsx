import { Button } from '@/components/ui/button';
import {
  ArrowRight,
  BarChart,
  ClipboardCheck,
  ListOrdered,
  Sparkles,
  Trophy,
  Users,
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

      <section className="py-16 md:py-24 bg-background">
        <div className="container mx-auto px-4">
          <div className="text-center">
            <h2 className="text-3xl md:text-4xl font-bold font-headline">
              All-in-One Tournament Management
            </h2>
            <p className="mt-4 text-lg text-muted-foreground max-w-3xl mx-auto">
              Everything you need to run a successful eFootball tournament,
              all in one place.
            </p>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            <FeatureCard
              icon={<Trophy className="h-8 w-8 text-primary" />}
              title="Tournament Creation"
              description="Easily create and configure tournaments with custom names, formats, and participant numbers."
            />
            <FeatureCard
              icon={<Users className="h-8 w-8 text-primary" />}
              title="Player Management"
              description="Register players for tournaments and manage the participant list with ease."
            />
            <FeatureCard
              icon={<Sparkles className="h-8 w-8 text-primary" />}
              title="AI Matchup Advisor"
              description="Leverage AI for fair initial seedings and match pairings, ensuring balanced competition."
            />
            <FeatureCard
              icon={<ClipboardCheck className="h-8 w-8 text-primary" />}
              title="Result Entry"
              description="Quickly enter and update match results to keep your tournament progressing."
            />
            <FeatureCard
              icon={<BarChart className="h-8 w-8 text-primary" />}
              title="Dynamic Brackets"
              description="Automatically generated tournament brackets that update in real-time as results are entered."
            />
            <FeatureCard
              icon={<ListOrdered className="h-8 w-8 text-primary" />}
              title="Live Standings"
              description="View up-to-the-minute standings for group stages and other tournament formats."
            />
          </div>
        </div>
      </section>
    </>
  );
}

const FeatureCard = ({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) => (
  <div className="p-6 rounded-lg border bg-card text-center items-center flex flex-col transition-all hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10">
    <div className="p-4 bg-primary/10 rounded-full mb-4">{icon}</div>
    <h3 className="text-xl font-semibold font-headline text-primary">
      {title}
    </h3>
    <p className="mt-2 text-muted-foreground flex-grow">{description}</p>
  </div>
);
