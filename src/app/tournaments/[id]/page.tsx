'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useFirestore, useDoc, useCollection, useUser, useMemoFirebase } from '@/firebase';
import { doc, collection, addDoc, serverTimestamp, writeBatch, runTransaction, updateDoc, query, orderBy } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Users, PlusCircle, Trophy, Flame } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';

type Tournament = {
  name: string;
  status: string;
  format: string;
  maxParticipants: number;
  adminUserId: string;
};

type Player = {
  id: string;
  name: string;
  adminUserId: string;
  goalsScored: number;
};

type Match = {
    id: string;
    roundNumber: number;
    player1Id: string;
    player1Name: string;
    player2Id: string;
    player2Name: string;
    player1Score?: number;
    player2Score?: number;
    status: 'scheduled' | 'completed';
    winnerId?: string;
}

export default function ManageTournamentPage() {
  const params = useParams();
  const tournamentId = params.id as string;
  const firestore = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();

  const [newPlayerName, setNewPlayerName] = useState('');
  const [isAddingPlayer, setIsAddingPlayer] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [scores, setScores] = useState<{ [key: string]: { p1: string; p2: string } }>({});
  const [savingScore, setSavingScore] = useState<string | null>(null);

  const tournamentRef = useMemoFirebase(
    () => (tournamentId ? doc(firestore, 'tournaments', tournamentId) : null),
    [firestore, tournamentId]
  );
  const { data: tournament, isLoading: isLoadingTournament } = useDoc<Tournament>(tournamentRef);

  const playersCollectionRef = useMemoFirebase(
    () => (tournamentId ? collection(firestore, 'tournaments', tournamentId, 'players') : null),
    [firestore, tournamentId]
  );
  const { data: players, isLoading: isLoadingPlayers } = useCollection<Player>(playersCollectionRef);

  const matchesCollectionRef = useMemoFirebase(
    () => (tournamentId ? query(collection(firestore, 'tournaments', tournamentId, 'matches'), orderBy('roundNumber'), orderBy('createdAt')) : null),
    [firestore, tournamentId]
  );
  const { data: matches, isLoading: isLoadingMatches } = useCollection<Match>(matchesCollectionRef);

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !tournament || !newPlayerName.trim() || !playersCollectionRef) return;

    if (user.uid !== tournament.adminUserId) {
      toast({ variant: 'destructive', title: 'Unauthorized', description: 'Only the tournament admin can add players.' });
      return;
    }

    if (players && players.length >= tournament.maxParticipants) {
      toast({ variant: 'destructive', title: 'Player limit reached', description: 'Cannot add more players.' });
      return;
    }

    setIsAddingPlayer(true);
    try {
        await addDoc(playersCollectionRef, {
            name: newPlayerName.trim(),
            adminUserId: tournament.adminUserId,
            goalsScored: 0,
            createdAt: serverTimestamp(),
        });
        setNewPlayerName('');
        toast({ title: 'Player Added', description: `${newPlayerName.trim()} has been added to the tournament.` });
    } catch (error) {
      console.error('Error adding player:', error);
      toast({ variant: 'destructive', title: 'Error', description: 'Could not add the player. Please try again.' });
    } finally {
      setIsAddingPlayer(false);
    }
  };

  const handleGenerateFixtures = async () => {
    if (!players || players.length < 2 || !tournamentRef || !tournament) return;
    setIsGenerating(true);

    const shuffledPlayers = [...players].sort(() => Math.random() - 0.5);
    const matchesCollectionRef = collection(firestore, 'tournaments', tournamentId, 'matches');
    const batch = writeBatch(firestore);

    for (let i = 0; i < shuffledPlayers.length; i += 2) {
      const player1 = shuffledPlayers[i];
      const player2 = shuffledPlayers[i + 1];
      if (player1 && player2) {
        const newMatchRef = doc(matchesCollectionRef);
        batch.set(newMatchRef, {
          roundNumber: 1,
          player1Id: player1.id,
          player1Name: player1.name,
          player2Id: player2.id,
          player2Name: player2.name,
          status: 'scheduled',
          adminUserId: tournament.adminUserId,
          createdAt: serverTimestamp(),
        });
      }
    }

    batch.update(tournamentRef, { status: 'in-progress' });

    try {
        await batch.commit();
        toast({ title: 'Fixtures Generated!', description: 'The first round of matches has been created.' });
    } catch(error) {
        console.error("Error generating fixtures: ", error);
        toast({ variant: 'destructive', title: 'Error', description: 'Could not generate fixtures.' });
    } finally {
        setIsGenerating(false);
    }
  };

  const handleScoreChange = (matchId: string, player: 'p1' | 'p2', value: string) => {
    setScores(prev => ({
        ...prev,
        [matchId]: {
            ...prev[matchId],
            [player]: value,
        }
    }));
  };

  const handleSaveScore = async (match: Match) => {
    const score = scores[match.id];
    if (!score || !score.p1 || !score.p2) {
        toast({ variant: 'destructive', title: 'Invalid Score', description: 'Please enter scores for both players.' });
        return;
    }
    setSavingScore(match.id);

    const p1Score = parseInt(score.p1, 10);
    const p2Score = parseInt(score.p2, 10);
    if (isNaN(p1Score) || isNaN(p2Score)) {
        toast({ variant: 'destructive', title: 'Invalid Score', description: 'Scores must be numbers.' });
        setSavingScore(null);
        return;
    }

    const matchRef = doc(firestore, 'tournaments', tournamentId, 'matches', match.id);
    const player1Ref = doc(firestore, 'tournaments', tournamentId, 'players', match.player1Id);
    const player2Ref = doc(firestore, 'tournaments', tournamentId, 'players', match.player2Id);

    try {
      await runTransaction(firestore, async (transaction) => {
        const p1Doc = await transaction.get(player1Ref);
        const p2Doc = await transaction.get(player2Ref);

        if (!p1Doc.exists() || !p2Doc.exists()) { throw "One or more player documents not found!"; }

        // Update match
        const winnerId = p1Score > p2Score ? match.player1Id : p2Score > p1Score ? match.player2Id : null;
        transaction.update(matchRef, {
          player1Score: p1Score,
          player2Score: p2Score,
          status: 'completed',
          winnerId: winnerId,
          updatedAt: serverTimestamp(),
        });
        
        // Update player goals
        const p1Goals = (p1Doc.data().goalsScored || 0) + p1Score;
        transaction.update(player1Ref, { goalsScored: p1Goals });

        const p2Goals = (p2Doc.data().goalsScored || 0) + p2Score;
        transaction.update(player2Ref, { goalsScored: p2Goals });
      });
      toast({ title: 'Score Saved', description: `Match result for ${match.player1Name} vs ${match.player2Name} recorded.`});
    } catch (error) {
      console.error('Transaction failed: ', error);
      toast({ variant: 'destructive', title: 'Error Saving Score', description: 'Could not save the score. Please try again.' });
    } finally {
      setSavingScore(null);
    }
  };
  
  const playersCount = players?.length ?? 0;
  const maxPlayers = tournament?.maxParticipants ?? 0;
  const isPlayerLimitReached = maxPlayers > 0 && playersCount >= maxPlayers;
  const areFixturesGenerated = matches && matches.length > 0;

  const topScorers = players ? [...players].sort((a, b) => b.goalsScored - a.goalsScored).slice(0, 5) : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2 space-y-8">
        <Card>
            <CardHeader>
            <CardTitle className="font-headline flex items-center gap-2">
                <Users className="h-6 w-6" />
                Manage Players
            </CardTitle>
            <CardDescription>
                Add players to your tournament. Once the player limit is reached, you can generate fixtures.
            </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
            {isLoadingTournament ? <Skeleton className="h-10 w-full" />
            : !isPlayerLimitReached && !areFixturesGenerated && (
                <form onSubmit={handleAddPlayer} className="flex items-end gap-4">
                    <div className="grid gap-2 flex-1">
                    <Label htmlFor="player-name">New Player Name</Label>
                    <Input
                        id="player-name"
                        placeholder="Enter player's name"
                        value={newPlayerName}
                        onChange={(e) => setNewPlayerName(e.target.value)}
                        disabled={isAddingPlayer}
                    />
                    </div>
                    <Button type="submit" disabled={isAddingPlayer || !newPlayerName.trim()}>
                    <PlusCircle className="mr-2 h-4 w-4" /> {isAddingPlayer ? 'Adding...' : 'Add Player'}
                    </Button>
                </form>
                )}

            <Card>
                <CardHeader>
                <CardTitle className='text-xl'>Player List ({playersCount} / {maxPlayers > 0 ? maxPlayers : '...'})</CardTitle>
                </CardHeader>
                <CardContent>
                {isLoadingPlayers ? (
                    <div className="space-y-2">
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-8 w-full" />
                    </div>
                ) : players && players.length > 0 ? (
                    <Table>
                    <TableHeader>
                        <TableRow>
                        <TableHead>#</TableHead>
                        <TableHead>Player Name</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {players.map((player, index) => (
                        <TableRow key={player.id}>
                            <TableCell>{index + 1}</TableCell>
                            <TableCell className="font-medium">{player.name}</TableCell>
                        </TableRow>
                        ))}
                    </TableBody>
                    </Table>
                ) : (
                    <p className="text-muted-foreground text-center">No players added yet.</p>
                )}
                </CardContent>
            </Card>
            
            {isPlayerLimitReached && !areFixturesGenerated && (
                <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-dashed p-8 text-center">
                    <h3 className="text-xl font-semibold">Ready to Start?</h3>
                    <p className="text-muted-foreground">All player slots are filled. You can now generate the tournament fixtures.</p>
                    <Button size="lg" onClick={handleGenerateFixtures} disabled={isGenerating}>
                        {isGenerating ? 'Generating...' : 'Generate Fixtures'}
                    </Button>
                </div>
            )}
            </CardContent>
        </Card>
        
        {areFixturesGenerated && (
            <Card>
                <CardHeader>
                    <CardTitle className="font-headline">Fixtures</CardTitle>
                    <CardDescription>Enter scores for each match. Winners will advance.</CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoadingMatches ? <Skeleton className="h-40 w-full" /> : 
                        matches && matches.length > 0 ? (
                           <div className="space-y-4">
                             {matches.map(match => (
                                <Card key={match.id} className={match.status === 'completed' ? 'bg-muted/50' : ''}>
                                    <CardHeader className="p-4">
                                        <CardTitle className="text-lg flex justify-between items-center">
                                            <span>Round {match.roundNumber}</span>
                                            <Badge variant={match.status === 'completed' ? 'secondary' : 'default'}>{match.status}</Badge>
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-4 grid grid-cols-3 items-center gap-4">
                                        <div className="text-right font-semibold">{match.player1Name}</div>
                                        {match.status === 'scheduled' ? (
                                            <div className="flex items-center justify-center gap-2">
                                                <Input type="number" min="0" placeholder="0" className="w-16 text-center" value={scores[match.id]?.p1 ?? ''} onChange={(e) => handleScoreChange(match.id, 'p1', e.target.value)} disabled={savingScore === match.id} />
                                                <span>-</span>
                                                <Input type="number" min="0" placeholder="0" className="w-16 text-center" value={scores[match.id]?.p2 ?? ''} onChange={(e) => handleScoreChange(match.id, 'p2', e.target.value)} disabled={savingScore === match.id} />
                                            </div>
                                        ) : (
                                            <div className="text-center font-bold text-2xl">
                                                <span>{match.player1Score}</span> - <span>{match.player2Score}</span>
                                            </div>
                                        )}
                                        <div className="font-semibold">{match.player2Name}</div>
                                    </CardContent>
                                    {match.status === 'scheduled' && (
                                        <CardFooter className="p-4 flex justify-center">
                                            <Button onClick={() => handleSaveScore(match)} disabled={savingScore === match.id}>
                                                {savingScore === match.id ? 'Saving...' : 'Save Score'}
                                            </Button>
                                        </CardFooter>
                                    )}
                                     {match.status === 'completed' && match.winnerId && (
                                        <CardFooter className="p-4 pt-0 flex justify-center text-sm text-muted-foreground">
                                            Winner: {players.find(p => p.id === match.winnerId)?.name}
                                        </CardFooter>
                                    )}
                                </Card>
                             ))}
                           </div>
                        ) : (
                            <p className="text-muted-foreground text-center">No matches generated yet.</p>
                        )
                    }
                </CardContent>
            </Card>
        )}
      </div>
      
      <div className="space-y-8">
        <Card>
            <CardHeader>
                <CardTitle className="font-headline flex items-center gap-2">
                    <Flame className="h-6 w-6 text-orange-500" />
                    Golden Boot Race
                </CardTitle>
                <CardDescription>Top goal scorers of the tournament.</CardDescription>
            </CardHeader>
            <CardContent>
                {isLoadingPlayers ? <Skeleton className="h-40 w-full" /> : 
                    topScorers.length > 0 ? (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Rank</TableHead>
                                    <TableHead>Player</TableHead>
                                    <TableHead className="text-right">Goals</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {topScorers.map((player, index) => (
                                    <TableRow key={player.id}>
                                        <TableCell className="font-bold">{index + 1}</TableCell>
                                        <TableCell>{player.name}</TableCell>
                                        <TableCell className="text-right font-bold">{player.goalsScored}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    ) : (
                        <p className="text-muted-foreground text-center">No scores recorded yet.</p>
                    )
                }
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
