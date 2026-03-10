'use client';

import { Button } from "@/components/ui/button";
import { PlusCircle, Trophy } from "lucide-react";
import Link from "next/link";
import { useUser, useFirestore, useCollection, useMemoFirebase } from "@/firebase";
import { collection, query, where } from "firebase/firestore";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardPage() {
  const { user } = useUser();
  const firestore = useFirestore();

  const tournamentsQuery = useMemoFirebase(() => {
    if (!user || !firestore) return null;
    return query(collection(firestore, 'tournaments'), where('adminUserId', '==', user.uid));
  }, [firestore, user]);

  const { data: tournaments, isLoading } = useCollection(tournamentsQuery);

  return (
    <div className="container py-12">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-4xl font-bold font-headline tracking-tight">
          {user?.displayName ? `Hello, ${user.displayName}!` : 'Hello!'}
        </h1>
        <Button asChild size="lg">
          <Link href="/tournaments/create">
            <PlusCircle className="mr-2 h-5 w-5" /> Create New Tournament
          </Link>
        </Button>
      </div>

      <div>
        <h2 className="text-2xl font-bold mb-4">My Tournaments</h2>
        {isLoading && (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <Card>
                    <CardHeader>
                        <Skeleton className="h-6 w-3/4" />
                        <Skeleton className="h-4 w-1/2" />
                    </CardHeader>
                    <CardContent>
                        <Skeleton className="h-4 w-1/4" />
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader>
                        <Skeleton className="h-6 w-3/4" />
                        <Skeleton className="h-4 w-1/2" />
                    </CardHeader>
                    <CardContent>
                        <Skeleton className="h-4 w-1/4" />
                    </CardContent>
                </Card>
            </div>
        )}
        {!isLoading && tournaments?.length === 0 && (
           <div className="text-center py-16 border-2 border-dashed rounded-lg">
             <Trophy className="mx-auto h-12 w-12 text-muted-foreground" />
             <h3 className="mt-4 text-lg font-medium">No Tournaments Yet</h3>
             <p className="mt-1 text-sm text-muted-foreground">Get started by creating a new tournament.</p>
             <div className="mt-6">
                <Button asChild>
                    <Link href="/tournaments/create">
                        <PlusCircle className="mr-2 h-4 w-4" /> Create Tournament
                    </Link>
                </Button>
             </div>
           </div>
        )}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tournaments?.map((tournament) => (
            <Link href={`/tournaments/${tournament.id}`} key={tournament.id}>
              <Card className="hover:bg-accent transition-colors h-full">
                <CardHeader>
                  <CardTitle className="flex justify-between items-start">
                    <span className="truncate pr-4">{tournament.name}</span>
                    <Badge variant={tournament.status === 'active' ? 'default' : 'secondary'}>{tournament.status}</Badge>
                  </CardTitle>
                  <CardDescription>{tournament.numberOfPlayers} players</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground capitalize">{tournament.type}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
