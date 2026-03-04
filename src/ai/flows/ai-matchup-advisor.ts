'use server';
/**
 * @fileOverview An AI agent that suggests fair initial player seedings and match pairings for eFootball tournaments.
 *
 * - aiMatchupAdvisor - A function that handles the AI matchup advising process.
 * - AIMatchupAdvisorInput - The input type for the aiMatchupAdvisor function.
 * - AIMatchupAdvisorOutput - The return type for the aiMatchupAdvisor function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const PlayerInputSchema = z.object({
  id: z.string().describe('Unique identifier for the player.'),
  name: z.string().describe('The name of the player.'),
  eloRating: z.number().optional().describe('An optional ELO rating for the player, indicating skill level.'),
});
// PlayerInput type is used internally and for the structure of AIMatchupAdvisorInput, not directly exported.
type PlayerInput = z.infer<typeof PlayerInputSchema>;

const AIMatchupAdvisorInputSchema = z.object({
  players: z.array(PlayerInputSchema).describe('A list of players registered for the tournament, including their names and optional ELO ratings.'),
  tournamentType: z.enum(['single-elimination', 'group-stage']).describe('The type of tournament being created. "single-elimination" implies a bracket system, while "group-stage" implies players are organized into groups for initial matches.'),
});
export type AIMatchupAdvisorInput = z.infer<typeof AIMatchupAdvisorInputSchema>;

const SeededPlayerSchema = z.object({
  id: z.string().describe('Unique identifier of the seeded player.'),
  name: z.string().describe('The name of the seeded player.'),
  seed: z.number().describe('The seed number assigned to the player, with 1 being the highest seed.'),
});
// SeededPlayer type is used internally and for the structure of AIMatchupAdvisorOutput, not directly exported.
type SeededPlayer = z.infer<typeof SeededPlayerSchema>;

const MatchupSchema = z.object({
  player1Id: z.string().describe('The unique identifier of the first player in the matchup.'),
  player2Id: z.string().nullable().describe('The unique identifier of the second player in the matchup. Set to null if this player has a bye.'),
});
// Matchup type is used internally and for the structure of AIMatchupAdvisorOutput, not directly exported.
type Matchup = z.infer<typeof MatchupSchema>;

const AIMatchupAdvisorOutputSchema = z.object({
  seededPlayers: z.array(SeededPlayerSchema).describe('A list of players with their assigned seed numbers, ordered by seed.'),
  initialMatchups: z.array(MatchupSchema).describe('A list of initial match pairings for the first round of the tournament, structured to ensure balanced competition.'),
});
export type AIMatchupAdvisorOutput = z.infer<typeof AIMatchupAdvisorOutputSchema>;

export async function aiMatchupAdvisor(input: AIMatchupAdvisorInput): Promise<AIMatchupAdvisorOutput> {
  return aiMatchupAdvisorFlow(input);
}

const prompt = ai.definePrompt({
  name: 'aiMatchupAdvisorPrompt',
  input: {schema: AIMatchupAdvisorInputSchema},
  output: {schema: AIMatchupAdvisorOutputSchema},
  prompt: `You are an expert eFootball tournament organizer AI. Your task is to suggest fair initial player seedings and match pairings based on the provided player data and tournament type, aiming for balanced early-round competition.\n\nRegistered players:\n{{#each players}}\n- ID: {{{id}}}, Name: {{{name}}}{{#if eloRating}}, ELO: {{{eloRating}}}{{/if}}\n{{/each}}\n\nTournament Type: {{{tournamentType}}}\n\nInstructions:\n1.  **Seeding**: Assign a seed to each player. Higher ELO ratings should result in lower (better) seed numbers (e.g., 1 is the best seed). If ELO is unavailable or similar, distribute fairly. Output 'seededPlayers' array, sorted by seed.\n2.  **Initial Matchups**: Based on the seeds and 'tournamentType', create initial match pairings.\n    *   For 'single-elimination', pair high seeds with low seeds (1 vs. last, 2 vs. second-to-last, etc.) to balance the first round.\n    *   For 'group-stage', create balanced groups by distributing players of varying skill levels. Then, list pairwise matchups for the first round, ensuring all players are scheduled.\n    *   Ensure every player is included in either a 'seededPlayers' entry or an 'initialMatchups' entry.\n    *   If the total number of players is odd, one player will receive a bye. In such a case, set 'player2Id' to null for the matchup involving the player with the bye.\n\nGenerate the output strictly in JSON format according to the specified schema.`,
});

const aiMatchupAdvisorFlow = ai.defineFlow(
  {
    name: 'aiMatchupAdvisorFlow',
    inputSchema: AIMatchupAdvisorInputSchema,
    outputSchema: AIMatchupAdvisorOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
