'use client';

import { useMemo, useState, useTransition } from 'react';
import { useDoc, useCollection, useFirestore, useUser, useMemoFirebase } from '@/firebase';
import { doc, collection, query, orderBy } from 'firebase/firestore';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { addPlayer, generateFixtures, updateMatchScore } from '@/lib/actions';
import { Badge } from '@/components/ui/badge';
import { Users, Swords, Trophy } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

type Tournament = {
    name: string;
    numberOfPlayers: number;
    type: 'knockout' | 'league';
    status: 'draft' | 'active' | 'completed';
    adminUserId: string;
    winnerId?: string;
    winnerName?: string;
};

type Player = {
    id: string;
    name: string;
};

type Match = {
    id: string;
    player1Id: string;
    player2Id: string;
    player1Name: string;
    player2Name: string;
    round: number;
    status: 'pending' | 'completed';
    player1Score?: number;
    player2Score?: number;
    winnerId?: string;
}

function getRoundName(numPlayers: number) {
    if (numPlayers <= 2) return "Final";
    if (numPlayers <= 4) return "Semi-finals";
    if (numPlayers <= 8) return "Quarter-finals";
    return `Round of ${numPlayers}`;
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

function MatchScoreForm({ match, tournamentId, disabled }: { match: Match, tournamentId: string, disabled: boolean }) {
    const { toast } = useToast();
    const [isPending, startTransition] = useTransition();
    const [p1Score, setP1Score] = useState('');
    const [p2Score, setP2Score] = useState('');

    const handleUpdateScore = (e: React.FormEvent) => {
        e.preventDefault();
        const player1Score = parseInt(p1Score, 10);
        const player2Score = parseInt(p2Score, 10);

        if (isNaN(player1Score) || isNaN(player2Score) || player1Score < 0 || player2Score < 0) {
            toast({ variant: 'destructive', title: 'Invalid scores', description: 'Scores must be positive numbers.' });
            return;
        }

        if (player1Score === player2Score) {
            toast({ variant: 'destructive', title: 'No draws allowed', description: 'Please enter a winning score for knockout matches.' });
            return;
        }

        startTransition(async () => {
            const result = await updateMatchScore({ 
                matchId: match.id, 
                tournamentId, 
                player1Score, 
                player2Score 
            });
            if (result.success) {
                toast({ title: 'Score Updated!' });
            } else {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            }
        });
    }

    return (
        <form onSubmit={handleUpdateScore} className="flex items-center justify-center gap-2 mt-2">
            <Input 
                type="number" 
                min="0"
                value={p1Score}
                onChange={(e) => setP1Score(e.target.value)}
                className="w-16 h-8 text-center" 
                disabled={isPending || disabled}
                aria-label="Player 1 Score"
            />
             <span className="text-muted-foreground text-sm"> - </span>
             <Input 
                type="number"
                min="0"
                value={p2Score}
                onChange={(e) => setP2Score(e.target.value)}
                className="w-16 h-8 text-center"
                disabled={isPending || disabled}
                aria-label="Player 2 Score"
            />
            <Button size="sm" type="submit" variant="outline" disabled={isPending || disabled}>
                {isPending ? 'Saving...' : 'Save'}
            </Button>
        </form>
    );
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

    const rounds = useMemo(() => {
        if (!matches) return {};
        const groupedByRound = matches.reduce((acc, match) => {
            const round = match.round;
            if (!acc[round]) {
                acc[round] = [];
            }
            acc[round].push(match);
            return acc;
        }, {} as Record<number, Match[]>);

        return Object.keys(groupedByRound)
            .sort((a, b) => Number(a) - Number(b))
            .reduce((acc, roundKey) => {
                const roundNum = Number(roundKey);
                acc[roundNum] = groupedByRound[roundNum];
                return acc;
            }, {} as Record<number, Match[]>);

    }, [matches]);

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

    const isTournamentAdmin = user && tournament && user.uid === tournament.adminUserId;
    const canAddPlayers = tournament.status === 'draft' && players && players.length < tournament.numberOfPlayers && isTournamentAdmin;
    const canGenerateFixtures = tournament.status === 'draft' && players && players.length === tournament.numberOfPlayers && isTournamentAdmin;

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
                     <Badge variant={tournament.status === 'completed' ? 'destructive' : tournament.status === 'active' ? 'default' : 'secondary'}>{tournament.status}</Badge>
                </div>
            </header>

            {tournament.status === 'completed' && tournament.winnerName ? (
                 <Card className="my-8 text-center bg-card border-yellow-500 border-2 shadow-lg">
                    <CardHeader>
                        <div className="flex justify-center">
                            <Trophy className="h-16 w-16 text-yellow-500 animate-pulse" />
                        </div>
                        <CardTitle className="text-4xl font-bold font-headline mt-4">Tournament Champion!</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-3xl font-bold text-primary">{tournament.winnerName}</p>
                        <p className="text-muted-foreground mt-2">Congratulations on your victory!</p>
                    </CardContent>
                </Card>
            ) : (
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
                                    {tournament.status === 'draft' ? 'Fixtures will appear here once generated.' : 'Matches are organised by round.'}
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {tournament.status !== 'draft' && matches && matches.length > 0 ? (
                                     <Accordion type="single" collapsible className="w-full" defaultValue={`round-${Object.keys(rounds).pop()}`}>
                                        {Object.entries(rounds).map(([roundNum, roundMatches]) => {
                                            const numPlayers = roundMatches.length * 2;
                                            return (
                                                <AccordionItem value={`round-${roundNum}`} key={roundNum}>
                                                    <AccordionTrigger className="text-lg font-semibold">
                                                        {getRoundName(numPlayers)}
                                                    </AccordionTrigger>
                                                    <AccordionContent>
                                                        <div className="space-y-4 pt-2">
                                                            {roundMatches.map(match => (
                                                                <div key={match.id} className="p-4 border rounded-lg">
                                                                    <div className="flex items-center justify-center space-x-4 text-center">
                                                                        <span className={cn(
                                                                            "font-medium flex-1 text-right truncate",
                                                                            match.winnerId && match.winnerId === match.player1Id && "font-bold text-primary"
                                                                        )}>{match.player1Name}</span>
            
                                                                        {match.status === 'completed' && typeof match.player1Score === 'number' && typeof match.player2Score === 'number' ? (
                                                                            <span className="font-bold text-lg">{match.player1Score} - {match.player2Score}</span>
                                                                        ) : (
                                                                            <span className="text-muted-foreground">vs</span>
                                                                        )}
                                                                        
                                                                        <span className={cn(
                                                                            "font-medium flex-1 text-left truncate",
                                                                            match.winnerId && match.winnerId === match.player2Id && "font-bold text-primary"
                                                                        )}>{match.player2Name}</span>
                                                                    </div>
                                                                    <div className="text-center mt-2">
                                                                        {match.status === 'pending' && isTournamentAdmin ? (
                                                                            <MatchScoreForm match={match} tournamentId={tournamentId} disabled={isPending} />
                                                                        ) : (
                                                                             <Badge variant={match.status === 'completed' ? 'default' : 'secondary'}>{match.status}</Badge>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </AccordionContent>
                                                </AccordionItem>
                                            )
                                        })}
                                    </Accordion>
                                ) : (
                                     tournament.status !== 'draft' && <p className="text-sm text-muted-foreground text-center py-8">No matches found for this tournament.</p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            )}
        </div>
    );
}
