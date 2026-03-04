import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { PlusCircle, ArrowRight } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { PlaceHolderImages } from "@/lib/placeholder-images";

const tournaments = [
  { id: "1", name: "Summer Kickoff 2024", format: "Single Elimination", status: "Ongoing", players: 16, maxPlayers: 16 },
  { id: "2", name: "Pro-Am Community Cup", format: "Group Stage", status: "Completed", players: 32, maxPlayers: 32 },
  { id: "3", name: "Weekend Warriors League", format: "Single Elimination", status: "Upcoming", players: 8, maxPlayers: 16 },
  { id: "4", name: "Campus Champions", format: "Group Stage", status: "Upcoming", players: 0, maxPlayers: 32 },
];

export default function DashboardPage() {
  const cardImage = PlaceHolderImages.find(p => p.id === "tournament-card");

  return (
    <div className="container py-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold font-headline">Tournaments</h1>
        <Button asChild>
          <Link href="/tournaments/create">
            <PlusCircle className="mr-2 h-4 w-4" /> Create Tournament
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tournaments.map(tournament => (
          <Card key={tournament.id} className="flex flex-col hover:border-primary/50 transition-colors">
            <CardHeader className="p-0">
              {cardImage &&
                <div className="relative h-40 rounded-t-lg overflow-hidden">
                  <Image src={`${cardImage.imageUrl}&${tournament.id}`} alt={cardImage.description} fill className="object-cover" data-ai-hint={cardImage.imageHint}/>
                </div>
              }
               <div className="p-6">
                <CardTitle className="flex justify-between items-start">
                  <span className="font-headline">{tournament.name}</span>
                  <Badge variant={
                    tournament.status === 'Ongoing' ? 'default' :
                    tournament.status === 'Completed' ? 'secondary' : 'outline'
                  } className={tournament.status === 'Ongoing' ? `bg-primary/20 text-primary border-primary/40` : tournament.status === 'Completed' ? 'bg-muted text-muted-foreground' : ''}>
                    {tournament.status}
                  </Badge>
                </CardTitle>
                <CardDescription>{tournament.format}</CardDescription>
               </div>
            </CardHeader>
            <CardContent className="flex-grow p-6 pt-0">
              <div className="text-sm text-muted-foreground">Players: {tournament.players} / {tournament.maxPlayers}</div>
            </CardContent>
            <CardFooter className="p-6 pt-0">
              <Button asChild className="w-full">
                <Link href={`/tournaments/${tournament.id}`}>
                  View Tournament <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
