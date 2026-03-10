'use client';

import { z } from 'zod';
import { getFirestore, addDoc, collection, serverTimestamp, getDocs, doc, writeBatch, updateDoc, getDoc } from 'firebase/firestore';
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
        });
        return { success: true };
    } catch (error) {
        return { error: 'Failed to add player.' };
    }
}


export async function generateFixtures(tournamentId: string) {
    const { firestore } = initializeFirebase();

    try {
        const playersRef = collection(firestore, 'tournaments', tournamentId, 'players');
        const playersSnapshot = await getDocs(playersRef);
        const players = playersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as {name: string} }));

        if (players.length < 2) {
            return { error: 'Not enough players to generate fixtures.' };
        }
        
        // Simple shuffle
        const shuffledPlayers = players.sort(() => 0.5 - Math.random());

        const batch = writeBatch(firestore);
        const matchesRef = collection(firestore, 'tournaments', tournamentId, 'matches');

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

        const tournamentRef = doc(firestore, 'tournaments', tournamentId);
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

  // In knockout, a draw is not possible.
  if (player1Score === player2Score) {
      return { error: 'Scores cannot be a draw in a knockout tournament.' };
  }

  try {
    const matchRef = doc(firestore, 'tournaments', tournamentId, 'matches', matchId);
    const matchSnap = await getDoc(matchRef);

    if (!matchSnap.exists()) {
        return { error: 'Match not found.' };
    }

    const matchData = matchSnap.data();
    const winnerId = player1Score > player2Score ? matchData.player1Id : matchData.player2Id;
    
    await updateDoc(matchRef, {
      player1Score,
      player2Score,
      winnerId,
      status: 'completed',
    });

    return { success: true };
  } catch (error) {
    console.error("Update score error:", error);
    return { error: 'Failed to update score.' };
  }
}
