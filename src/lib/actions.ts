'use client';

import { z } from 'zod';
import { getFirestore, addDoc, collection, serverTimestamp, getDocs, doc, writeBatch, updateDoc, getDoc, query, where, runTransaction } from 'firebase/firestore';
import { initializeFirebase } from '@/firebase'; 


const CreateTournamentSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters.'),
  type: z.enum(['knockout', 'league']),
  numberOfPlayers: z.coerce.number(),
});

export async function createTournament(values: z.infer<typeof CreateTournamentSchema>, adminUserId: string) {
    const { firestore } = initializeFirebase();
  const validatedFields = CreateTournamentSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: 'Invalid fields.' };
  }

  const { name, type, numberOfPlayers } = validatedFields.data;

  try {
    const docRef = await addDoc(collection(firestore, 'tournaments'), {
      name,
      type,
      numberOfPlayers,
      adminUserId,
      status: 'draft',
      createdAt: serverTimestamp(),
    });
    return { success: true, tournamentId: docRef.id };
  } catch (error) {
    return { error: 'Failed to create tournament.' };
  }
}

const AddPlayerSchema = z.object({
    name: z.string().min(1, 'Player name cannot be empty.'),
    tournamentId: z.string(),
    adminUserId: z.string(),
})

export async function addPlayer(values: z.infer<typeof AddPlayerSchema>) {
    const { firestore } = initializeFirebase();
    const validatedFields = AddPlayerSchema.safeParse(values);

    if (!validatedFields.success) {
        return { error: 'Invalid fields.' };
    }
    const { name, tournamentId, adminUserId } = validatedFields.data;

    try {
        await addDoc(collection(firestore, 'tournaments', tournamentId, 'players'), {
            name,
            tournamentId,
            adminUserId,
            gamesPlayed: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            goalsScored: 0,
            points: 0,
        });
        return { success: true };
    } catch (error) {
        return { error: 'Failed to add player.' };
    }
}


export async function generateFixtures(tournamentId: string) {
    const { firestore } = initializeFirebase();
    
    try {
        const tournamentRef = doc(firestore, 'tournaments', tournamentId);
        const tournamentDoc = await getDoc(tournamentRef);
        const tournament = tournamentDoc.data();

        if (!tournament) {
            return { error: 'Tournament not found.' };
        }

        const playersRef = collection(firestore, 'tournaments', tournamentId, 'players');
        const playersSnapshot = await getDocs(playersRef);
        const players = playersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as {name: string} }));

        if (players.length < 2) {
            return { error: 'Not enough players to generate fixtures.' };
        }
        
        const batch = writeBatch(firestore);
        const matchesRef = collection(firestore, 'tournaments', tournamentId, 'matches');

        if (tournament.type === 'knockout') {
            const shuffledPlayers = players.sort(() => 0.5 - Math.random());
            for (let i = 0; i < shuffledPlayers.length; i += 2) {
                const player1 = shuffledPlayers[i];
                const player2 = shuffledPlayers[i + 1];

                if(player1 && player2) {
                    const newMatchRef = doc(matchesRef);
                    batch.set(newMatchRef, {
                        tournamentId,
                        round: 1,
                        player1Id: player1.id,
                        player2Id: player2.id,
                        player1Name: player1.name,
                        player2Name: player2.name,
                        status: 'pending',
                    });
                }
            }
        } else if (tournament.type === 'league') {
             let originalPlayers: ({id: string, name: string})[] = [...players];
            if (originalPlayers.length % 2 !== 0) {
                originalPlayers.push({ id: 'bye', name: 'Bye' });
            }

            const playerCount = originalPlayers.length;
            const numRounds = playerCount - 1;

            // --- Generate Fixtures for Leg 1 ---
            let rotatingPlayers = [...originalPlayers];
            for (let round = 0; round < numRounds; round++) {
                const matchday = round + 1;
                for (let i = 0; i < playerCount / 2; i++) {
                    const player1 = rotatingPlayers[i];
                    const player2 = rotatingPlayers[playerCount - 1 - i];

                    if (player1.id !== 'bye' && player2.id !== 'bye') {
                        const newMatchRef = doc(matchesRef);
                        batch.set(newMatchRef, {
                            tournamentId,
                            round: matchday,
                            player1Id: player1.id,
                            player2Id: player2.id,
                            player1Name: player1.name,
                            player2Name: player2.name,
                            status: 'pending',
                        });
                    }
                }
                // Rotate players for the next round, keeping the first player fixed.
                const last = rotatingPlayers.pop();
                if (last) {
                    rotatingPlayers.splice(1, 0, last);
                }
            }
            
            // --- Generate Fixtures for Leg 2 (reverse) ---
            rotatingPlayers = [...originalPlayers]; // Reset for second leg rotation
            for (let round = 0; round < numRounds; round++) {
                const matchday = round + 1 + numRounds; // Continue matchday numbering
                for (let i = 0; i < playerCount / 2; i++) {
                    const player1 = rotatingPlayers[i];
                    const player2 = rotatingPlayers[playerCount - 1 - i];

                    if (player1.id !== 'bye' && player2.id !== 'bye') {
                        const newMatchRef = doc(matchesRef);
                        // Swap players for the return fixture
                        batch.set(newMatchRef, {
                            tournamentId,
                            round: matchday,
                            player1Id: player2.id, // Swapped
                            player2Id: player1.id, // Swapped
                            player1Name: player2.name, // Swapped
                            player2Name: player1.name, // Swapped
                            status: 'pending',
                        });
                    }
                }
                 // Rotate players for the next round, keeping the first player fixed.
                const last = rotatingPlayers.pop();
                if (last) {
                    rotatingPlayers.splice(1, 0, last);
                }
            }
        }
        
        batch.update(tournamentRef, { status: 'active' });

        await batch.commit();

        return { success: true };
    } catch (error) {
        console.error("Fixture generation error:", error);
        return { error: 'Failed to generate fixtures.' };
    }
}

const UpdateScoreSchema = z.object({
  matchId: z.string(),
  tournamentId: z.string(),
  player1Score: z.coerce.number().min(0),
  player2Score: z.coerce.number().min(0),
});

export async function updateMatchScore(values: z.infer<typeof UpdateScoreSchema>) {
  const { firestore } = initializeFirebase();
  const validatedFields = UpdateScoreSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: 'Invalid score.' };
  }

  const { matchId, tournamentId, player1Score, player2Score } = validatedFields.data;

  try {
    await runTransaction(firestore, async (transaction) => {
        const tournamentRef = doc(firestore, 'tournaments', tournamentId);
        const tournamentSnap = await transaction.get(tournamentRef);
        if (!tournamentSnap.exists()) {
            throw new Error('Tournament not found.');
        }
        const tournament = tournamentSnap.data();

        const matchRef = doc(firestore, 'tournaments', tournamentId, 'matches', matchId);
        const matchSnap = await transaction.get(matchRef);
        if (!matchSnap.exists()) {
            throw new Error('Match not found.');
        }
        const matchData = matchSnap.data();

        if (tournament.type === 'knockout' && player1Score === player2Score) {
            throw new Error('Scores cannot be a draw in a knockout tournament.');
        }

        const winnerId = player1Score > player2Score ? matchData.player1Id : (player2Score > player1Score ? matchData.player2Id : null);

        // Update match
        transaction.update(matchRef, {
            player1Score,
            player2Score,
            winnerId,
            status: 'completed',
        });

        // Update player stats
        const p1Ref = doc(firestore, 'tournaments', tournamentId, 'players', matchData.player1Id);
        const p2Ref = doc(firestore, 'tournaments', tournamentId, 'players', matchData.player2Id);
        const p1Snap = await transaction.get(p1Ref);
        const p2Snap = await transaction.get(p2Ref);
        if (!p1Snap.exists() || !p2Snap.exists()) { throw new Error('Player not found.'); }
        const p1Data = p1Snap.data();
        const p2Data = p2Snap.data();
        
        const p1Update: any = { goalsScored: (p1Data.goalsScored || 0) + player1Score };
        const p2Update: any = { goalsScored: (p2Data.goalsScored || 0) + player2Score };

        if (tournament.type === 'league') {
            p1Update.gamesPlayed = (p1Data.gamesPlayed || 0) + 1;
            p2Update.gamesPlayed = (p2Data.gamesPlayed || 0) + 1;

            if (player1Score > player2Score) {
                p1Update.wins = (p1Data.wins || 0) + 1;
                p1Update.points = (p1Data.points || 0) + 3;
                p2Update.losses = (p2Data.losses || 0) + 1;
            } else if (player2Score > player1Score) {
                p2Update.wins = (p2Data.wins || 0) + 1;
                p2Update.points = (p2Data.points || 0) + 3;
                p1Update.losses = (p1Data.losses || 0) + 1;
            } else {
                p1Update.draws = (p1Data.draws || 0) + 1;
                p1Update.points = (p1Data.points || 0) + 1;
                p2Update.draws = (p2Data.draws || 0) + 1;
                p2Update.points = (p2Data.points || 0) + 1;
            }
        }
        
        transaction.update(p1Ref, p1Update);
        transaction.update(p2Ref, p2Update);

        if (tournament.type === 'knockout') {
            // Check if the round is complete
            const currentRound = matchData.round;
            const q = query(collection(firestore, 'tournaments', tournamentId, 'matches'), where('round', '==', currentRound));
            const roundMatchesSnap = await getDocs(q);
            
            let allRoundMatchesCompleted = true;
            const roundWinners = [];

            for (const d of roundMatchesSnap.docs) {
                const m = d.id === matchId ? { status: 'completed', winnerId, ...matchData } : d.data();
                if (m.status !== 'completed') {
                    allRoundMatchesCompleted = false;
                    break;
                }
                 const winner = m.winnerId === m.player1Id 
                    ? { id: m.player1Id, name: m.player1Name } 
                    : { id: m.player2Id, name: m.player2Name };
                roundWinners.push(winner);
            }
            
            if (allRoundMatchesCompleted) {
                if (roundWinners.length === 1) {
                    const finalWinner = roundWinners[0];
                    transaction.update(tournamentRef, {
                        status: 'completed',
                        winnerId: finalWinner.id,
                        winnerName: finalWinner.name,
                    });
                } else {
                    // Generate next round
                    const nextRound = currentRound + 1;
                    const shuffledWinners = roundWinners.sort(() => 0.5 - Math.random());
                    
                    for (let i = 0; i < shuffledWinners.length; i += 2) {
                        const player1 = shuffledWinners[i];
                        const player2 = shuffledWinners[i + 1];
                        if(player1 && player2) {
                            const newMatchRef = doc(collection(firestore, 'tournaments', tournamentId, 'matches'));
                            transaction.set(newMatchRef, {
                                tournamentId,
                                round: nextRound,
                                player1Id: player1.id,
                                player2Id: player2.id,
                                player1Name: player1.name,
                                player2Name: player2.name,
                                status: 'pending',
                            });
                        }
                    }
                }
            }
        }
    });
    return { success: true };

  } catch (error: any) {
    console.error("Update score error:", error);
    return { error: error.message || 'Failed to update score.' };
  }
}

export async function deleteTournament(tournamentId: string, adminUserId: string) {
    const { firestore } = initializeFirebase();
    try {
        const tournamentRef = doc(firestore, 'tournaments', tournamentId);
        const tournamentDoc = await getDoc(tournamentRef);

        if (!tournamentDoc.exists() || tournamentDoc.data().adminUserId !== adminUserId) {
            return { error: 'Unauthorized or tournament not found.' };
        }

        const batch = writeBatch(firestore);

        const playersRef = collection(firestore, 'tournaments', tournamentId, 'players');
        const playersSnap = await getDocs(playersRef);
        playersSnap.forEach(doc => batch.delete(doc.ref));

        const matchesRef = collection(firestore, 'tournaments', tournamentId, 'matches');
        const matchesSnap = await getDocs(matchesRef);
        matchesSnap.forEach(doc => batch.delete(doc.ref));

        batch.delete(tournamentRef);

        await batch.commit();

        return { success: true };
    } catch (error) {
        console.error("Delete tournament error:", error);
        return { error: 'Failed to delete tournament.' };
    }
}
