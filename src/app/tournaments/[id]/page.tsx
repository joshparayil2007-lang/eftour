'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useFirestore, useDoc, useCollection, useUser, useMemoFirebase } from '@/firebase';
import { doc, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Users, PlusCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

type Tournament = {
  name: string;
  status: string;
  format: string;
  maxParticipants: number;
  adminUserId: string;
};

type Player = {
  name: string;
  adminUserId: string;
};

export default function ManageTournamentPage() {
  const params = useParams();
  const tournamentId = params.id as string;
  const firestore = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();

  const [newPlayerName, setNewPlayerName] = useState('');
  const [isAddingPlayer, setIsAddingPlayer] = useState(false);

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

  const handleGenerateFixtures = () => {
    // TODO: Implement fixture generation logic
    toast({ title: 'Coming Soon!', description: 'Fixture generation will be implemented next.' });
  };
  
  const playersCount = players?.length ?? 0;
  const maxPlayers = tournament?.maxParticipants ?? 0;
  const isPlayerLimitReached = maxPlayers > 0 && playersCount >= maxPlayers;

  return (
    <div className="space-y-8">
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
          {isLoadingTournament ? (
            <Skeleton className="h-10 w-full" />
          ) : (
            !isPlayerLimitReached && (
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
            )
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
          
          {isPlayerLimitReached && (
             <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-dashed p-8 text-center">
                <h3 className="text-xl font-semibold">Ready to Start?</h3>
                <p className="text-muted-foreground">All player slots are filled. You can now generate the tournament fixtures.</p>
                 <Button size="lg" onClick={handleGenerateFixtures}>
                    Generate Fixtures
                 </Button>
             </div>
          )}

        </CardContent>
      </Card>
    </div>
  );
}
