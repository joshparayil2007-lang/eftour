'use client';

import { useMemo, useState, useTransition } from 'react';
import { useDoc, useCollection, useFirestore, useUser, useMemoFirebase } from '@/firebase';
import { doc, collection, query, orderBy } from 'firebase/firestore';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { addPlayer, generateFixtures } from '@/lib/actions';
import { Badge } from '@/components/ui/badge';
import { Users, Swords, Trophy, ListOrdered } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

type Tournament = {
    name: string;
    numberOfPlayers: number;
    type: 'knockout' | 'league';
    status: 'draft' | 'active' | 'completed';
    adminUserId: string;
};

type Player = {
    id: string;
    name: string;
};

type Match = {
    id: string;
    player1Name: string;
    player2Name: string;
    round: number;
    status: 'pending' | 'completed';
}

function TournamentLoadingSkeleton() {
    return (
        <div className="container py-12 space-y-8">
            <Skeleton className="h-10 w-1/2" />
            <div className="grid gap-8 md:grid-cols-2">
                <Card>
                    <CardHeader>
                        <Skeleton className="h-7 w-1/2" />
                        <Skeleton className="h-4 w-3/4" />
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <Skeleton className="h-10 w-full" />
                            <div className="space-y-2">
                                <Skeleton className="h-8 w-full" />
                                <Skeleton className="h-8 w-full" />
                                <Skeleton className="h-8 w-full" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <Skeleton className="h-7 w-1/2" />
                         <Skeleton className="h-4 w-3/4" />
                    </CardHeader>
                     <CardContent>
                        <Skeleton className="h-12 w-full" />
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}


export default function TournamentPage() {
    const params = useParams();
    const tournamentId = params.tournamentId as string;
    const firestore = useFirestore();
    const { user } = useUser();
    const { toast } = useToast();
    const [isPending, startTransition] = useTransition();
    const [newPlayerName, setNewPlayerName] = useState('');

    const tournamentRef = useMemoFirebase(() => {
        if (!firestore || !tournamentId) return null;
        return doc(firestore, 'tournaments', tournamentId);
    }, [firestore, tournamentId]);
    const { data: tournament, isLoading: isLoadingTournament } = useDoc<Tournament>(tournamentRef);

    const playersQuery = useMemoFirebase(() => {
        if (!firestore || !tournamentId) return null;
        return query(collection(firestore, 'tournaments', tournamentId, 'players'));
    }, [firestore, tournamentId]);
    const { data: players, isLoading: isLoadingPlayers } = useCollection<Player>(playersQuery);

    const matchesQuery = useMemoFirebase(() => {
        if (!firestore || !tournamentId) return null;
        return query(collection(firestore, 'tournaments', tournamentId, 'matches'), orderBy('round'));
    }, [firestore, tournamentId]);
    const { data: matches, isLoading: isLoadingMatches } = useCollection<Match>(matchesQuery);

    const handleAddPlayer = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newPlayerName.trim() || !user || !tournament) return;

        if (players && players.length >= tournament.numberOfPlayers) {
            toast({ variant: 'destructive', title: "Player limit reached" });
            return;
        }

        startTransition(async () => {
            const result = await addPlayer({ name: newPlayerName, tournamentId, adminUserId: user.uid });
            if (result.success) {
                toast({ title: 'Player Added!', description: `${newPlayerName} is now in the tournament.` });
                setNewPlayerName('');
            } else {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            }
        });
    };

    const handleGenerateFixtures = () => {
        startTransition(async () => {
            const result = await generateFixtures(tournamentId);
            if (result.success) {
                toast({ title: 'Fixtures Generated!', description: 'The first round of matches is ready.' });
            } else {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            }
        });
    };
    
    const isLoading = isLoadingTournament || isLoadingPlayers || isLoadingMatches;

    if (isLoading) {
        return <TournamentLoadingSkeleton />;
    }

    if (!tournament) {
        return <div className="container py-12 text-center">Tournament not found.</div>;
    }

    const canAddPlayers = tournament.status === 'draft' && players && players.length < tournament.numberOfPlayers;
    const canGenerateFixtures = tournament.status === 'draft' && players && players.length === tournament.numberOfPlayers;

    return (
        <div className="container py-12">
            <header className="mb-8">
                <h1 className="text-4xl font-bold font-headline tracking-tight">{tournament.name}</h1>
                <div className="flex items-center gap-4 mt-2 text-muted-foreground">
                    <div className="flex items-center gap-2">
                        <Trophy className="h-4 w-4" />
                        <span className="capitalize">{tournament.type}</span>
                    </div>
                     <div className="flex items-center gap-2">
                        <Users className="h-4 w-4" />
                        <span>{players?.length || 0} / {tournament.numberOfPlayers} players</span>
                    </div>
                     <Badge variant={tournament.status === 'active' ? 'default' : 'secondary'}>{tournament.status}</Badge>
                </div>
            </header>

            <div className="grid gap-8 md:grid-cols-2">
                <div>
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2"><Users /> Players</CardTitle>
                            <CardDescription>
                                {tournament.status === 'draft' ? `Add ${tournament.numberOfPlayers} players to begin.` : `All ${tournament.numberOfPlayers} players have joined.`}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {canAddPlayers && (
                                <form onSubmit={handleAddPlayer} className="flex gap-2 mb-4">
                                    <Input
                                        placeholder="Enter player name"
                                        value={newPlayerName}
                                        onChange={(e) => setNewPlayerName(e.target.value)}
                                        disabled={isPending}
                                    />
                                    <Button type="submit" disabled={isPending || !newPlayerName.trim()}>
                                        {isPending ? 'Adding...' : 'Add'}
                                    </Button>
                                </form>
                            )}

                            {canGenerateFixtures && (
                                <div className="p-4 border-2 border-dashed rounded-lg text-center">
                                    <p className="text-sm text-muted-foreground mb-4">All player slots are filled. You can now generate the fixtures.</p>
                                    <Button onClick={handleGenerateFixtures} disabled={isPending}>
                                        {isPending ? 'Generating...' : 'Generate Fixtures'}
                                    </Button>
                                </div>
                            )}

                            {players && players.length > 0 && (
                                <div className="space-y-2 mt-4">
                                    {players.map((player, index) => (
                                        <div key={player.id} className="flex items-center justify-between p-2 rounded-md bg-muted/50">
                                            <div className="flex items-center gap-3">
                                                <span className="text-sm font-bold text-muted-foreground">{index + 1}</span>
                                                <p>{player.name}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
                <div>
                     <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2"><Swords /> Fixtures</CardTitle>
                             <CardDescription>
                                {tournament.status === 'draft' ? 'Fixtures will appear here once generated.' : `Round ${matches && matches.length > 0 ? matches[0].round : 1} matches.`}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {tournament.status !== 'draft' && matches && matches.length > 0 && (
                                <div className="space-y-4">
                                    {matches.map(match => (
                                        <div key={match.id} className="p-4 border rounded-lg">
                                            <div className="flex items-center justify-center space-x-4 text-center">
                                                <span className="font-medium flex-1 text-right truncate">{match.player1Name}</span>
                                                <span className="text-muted-foreground">vs</span>
                                                <span className="font-medium flex-1 text-left truncate">{match.player2Name}</span>
                                            </div>
                                            <div className="text-center mt-2">
                                                <Badge variant="outline">{match.status}</Badge>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                             {tournament.status !== 'draft' && matches?.length === 0 && !isLoadingMatches && (
                                <p className="text-sm text-muted-foreground text-center py-8">No matches found for this tournament.</p>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
