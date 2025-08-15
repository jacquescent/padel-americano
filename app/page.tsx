"use client";
import React, { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Trophy, RefreshCw, Plus, CheckCircle2 } from "lucide-react";

// --- Types ---
interface Pair {
  id: string;
  name: string;
}

interface Match {
  home: number; // index of pair in pairs array
  away: number; // index of pair in pairs array
  homeScore: number | null;
  awayScore: number | null;
  locked?: boolean; // optional lock flag if we want to freeze a match
}

// There are 4 fixed pairs. Each round has 2 matches. These 3 rounds cover all unique matchups.
// After round 3, we loop back to round 1 and continue accumulating points.
const BASE_ROUNDS: Array<[Match, Match]> = [
  [
    { home: 0, away: 3, homeScore: null, awayScore: null }, // A vs D
    { home: 1, away: 2, homeScore: null, awayScore: null }, // B vs C
  ],
  [
    { home: 0, away: 2, homeScore: null, awayScore: null }, // A vs C
    { home: 3, away: 1, homeScore: null, awayScore: null }, // D vs B
  ],
  [
    { home: 0, away: 1, homeScore: null, awayScore: null }, // A vs B
    { home: 2, away: 3, homeScore: null, awayScore: null }, // C vs D
  ],
];

function cloneRoundTemplate(roundIndex: number): [Match, Match] {
  const template = BASE_ROUNDS[roundIndex % BASE_ROUNDS.length];
  return [
    { ...template[0], homeScore: null, awayScore: null, locked: false },
    { ...template[1], homeScore: null, awayScore: null, locked: false },
  ];
}

function nameOrPlaceholder(pairs: Pair[], idx: number) {
  return pairs[idx]?.name || `Team ${idx + 1}`;
}

export default function PadelAmericanoApp() {
  const [pairs, setPairs] = useState<Pair[]>([]);
  const [newPairName, setNewPairName] = useState("");

  const [started, setStarted] = useState(false);
  const [currentRoundIndex, setCurrentRoundIndex] = useState(0); // zero-based counter, increases forever
  const [rounds, setRounds] = useState<Array<[Match, Match]>>([cloneRoundTemplate(0)]);

  // Add a new pair (up to 4)
  const addPair = () => {
    const trimmed = newPairName.trim();
    if (!trimmed) return;
    if (pairs.length >= 4) return;
    setPairs((prev) => [...prev, { id: crypto.randomUUID(), name: trimmed }]);
    setNewPairName("");
  };

  const resetTournament = () => {
    setPairs([]);
    setStarted(false);
    setCurrentRoundIndex(0);
    setRounds([cloneRoundTemplate(0)]);
  };

  const startAllowed = pairs.length === 4;

  const ensureRoundExists = (idx: number) => {
    setRounds((prev) => {
      if (idx < prev.length) return prev;
      const copy = [...prev];
      // create rounds until idx exists
      for (let i = prev.length; i <= idx; i++) {
        copy.push(cloneRoundTemplate(i));
      }
      return copy;
    });
  };

  // Auto-compute the rival score so the sum is 21
  const handleScoreChange = (
    matchIdx: 0 | 1,
    side: "home" | "away",
    value: string
  ) => {
    const n = Math.max(0, Math.min(21, Number(value.replace(/[^0-9]/g, "")) || 0));
    setRounds((prev) => {
      const copy = structuredClone(prev);
      const round = copy[currentRoundIndex];
      const m = round[matchIdx];
      if (m.locked) return prev; // ignore changes to locked matches
      if (side === "home") {
        m.homeScore = n;
        m.awayScore = 21 - n;
      } else {
        m.awayScore = n;
        m.homeScore = 21 - n;
      }
      return copy;
    });
  };

  const lockMatch = (matchIdx: 0 | 1) => {
    setRounds((prev) => {
      const copy = structuredClone(prev);
      const m = copy[currentRoundIndex][matchIdx];
      if (m.homeScore == null || m.awayScore == null) return prev;
      m.locked = true;
      return copy;
    });
  };

  const currentRound = rounds[currentRoundIndex];
  const currentRoundCompleted = currentRound?.every((m) => m.homeScore != null && m.awayScore != null && m.locked);

  const goToNextRound = () => {
    if (!currentRoundCompleted) return;
    const nextIndex = currentRoundIndex + 1;
    ensureRoundExists(nextIndex);
    setCurrentRoundIndex(nextIndex);
  };

  // Compute standings as the sum of all locked match scores across all rounds
  const standings = useMemo(() => {
    const totals = new Array(Math.max(4, pairs.length || 4)).fill(0);
    rounds.forEach((round) => {
      round.forEach((m) => {
        if (m.locked && m.homeScore != null && m.awayScore != null) {
          totals[m.home] += m.homeScore;
          totals[m.away] += m.awayScore;
        }
      });
    });
    return totals
      .map((points, idx) => ({ teamIdx: idx, name: nameOrPlaceholder(pairs, idx), points }))
      .sort((a, b) => b.points - a.points);
  }, [rounds, pairs]);

  // Past rounds list (only locked scores)
  const pastRounds = useMemo(() => {
    return rounds
      .map((r, idx) => ({ idx, matches: r }))
      .filter((r) => r.matches.every((m) => m.locked));
  }, [rounds]);

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-white to-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Trophy className="h-6 w-6" /> Padel Americano — Fixed Pairs
          </h1>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={resetTournament}>
              <RefreshCw className="mr-2 h-4 w-4" /> Reset
            </Button>
          </div>
        </header>

        {/* Setup Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Setup — Add 4 Pairs</span>
              <Badge variant={startAllowed ? "default" : "secondary"}>{pairs.length}/4</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="flex gap-2">
                <Input
                  placeholder="Pair name (e.g., Anna & Ola)"
                  value={newPairName}
                  onChange={(e) => setNewPairName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addPair()}
                />
                <Button onClick={addPair} disabled={pairs.length >= 4 || !newPairName.trim()}>
                  <Plus className="mr-2 h-4 w-4" /> Add
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Alert className="w-full">
                  <AlertTitle>Format recap</AlertTitle>
                  <AlertDescription>
                    4 fixed pairs. Two matches per round. Each match ends when the total reaches 21 points
                    (e.g. 12–9). Enter one side’s score → the rival auto-fills to 21.
                  </AlertDescription>
                </Alert>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center justify-between rounded-xl border bg-white p-3">
                  <span className="font-medium">Team {i + 1}</span>
                  <span className="truncate text-slate-600">{pairs[i]?.name || <em className="text-slate-400">(empty)</em>}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-600">
                {startAllowed ? "You're good to go!" : "Add all four pair names to start."}
              </div>
              <Button onClick={() => setStarted(true)} disabled={!startAllowed || started}>
                Start tournament
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Current Round */}
        {started && (
          <Card className="border-2 border-slate-200">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>
                  Current round <Badge className="ml-2" variant="secondary">{currentRoundIndex + 1}</Badge>
                </span>
                <div className="text-sm text-slate-600">Both matches must be locked to continue</div>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[0, 1].map((mi) => {
                  const m = currentRound[mi as 0 | 1];
                  const homeName = nameOrPlaceholder(pairs, m.home);
                  const awayName = nameOrPlaceholder(pairs, m.away);
                  const homeVal = m.homeScore ?? "";
                  const awayVal = m.awayScore ?? "";
                  const winner =
                    m.homeScore != null && m.awayScore != null
                      ? m.homeScore > m.awayScore
                        ? "home"
                        : "away"
                      : null;

                  return (
                    <div key={mi} className="rounded-2xl border bg-white p-4 shadow-sm">
                      <div className="mb-3 flex items-center justify-between">
                        <div className="font-semibold">Match {mi + 1}</div>
                        {m.locked ? (
                          <Badge variant="default" className="flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Locked
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Editing</Badge>
                        )}
                      </div>

                      <div className="space-y-3">
                        {/* Home side */}
                        <div className={`grid grid-cols-5 items-center gap-2 rounded-xl p-2 ${winner === "home" && m.locked ? "bg-emerald-50" : ""}`}>
                          <Label className="col-span-3 truncate">{homeName}</Label>
                          <Input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={21}
                            className="col-span-2"
                            value={homeVal}
                            disabled={m.locked}
                            onChange={(e) => handleScoreChange(mi as 0 | 1, "home", e.target.value)}
                          />
                        </div>
                        {/* Away side */}
                        <div className={`grid grid-cols-5 items-center gap-2 rounded-xl p-2 ${winner === "away" && m.locked ? "bg-emerald-50" : ""}`}>
                          <Label className="col-span-3 truncate">{awayName}</Label>
                          <Input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={21}
                            className="col-span-2"
                            value={awayVal}
                            disabled={m.locked}
                            onChange={(e) => handleScoreChange(mi as 0 | 1, "away", e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            // clear this match
                            setRounds((prev) => {
                              const copy = structuredClone(prev);
                              copy[currentRoundIndex][mi as 0 | 1].homeScore = null;
                              copy[currentRoundIndex][mi as 0 | 1].awayScore = null;
                              copy[currentRoundIndex][mi as 0 | 1].locked = false;
                              return copy;
                            });
                          }}
                          disabled={m.locked === false && m.homeScore == null && m.awayScore == null}
                        >
                          Clear
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => lockMatch(mi as 0 | 1)}
                          disabled={m.locked || m.homeScore == null || m.awayScore == null}
                        >
                          Lock match
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <Separator />

              <div className="flex items-center justify-between">
                <div className="text-sm text-slate-600">
                  Enter either side's score → the rival auto-fills to 21.
                </div>
                <Button onClick={goToNextRound} disabled={!currentRoundCompleted}>
                  Next round
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Standings */}
        {started && (
          <Card>
            <CardHeader>
              <CardTitle>Standings (total accumulated points)</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Place</TableHead>
                    <TableHead>Pair</TableHead>
                    <TableHead className="text-right">Points</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {standings.map((row, i) => (
                    <TableRow key={row.teamIdx} className={i === 0 ? "bg-amber-50" : undefined}>
                      <TableCell className="font-medium">{i + 1}</TableCell>
                      <TableCell>{row.name}</TableCell>
                      <TableCell className="text-right">{row.points}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Past Rounds */}
        {started && pastRounds.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Past rounds</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              {pastRounds.map((r) => (
                <div key={r.idx} className="rounded-xl border bg-white p-3">
                  <div className="mb-2 text-sm font-medium text-slate-600">Round {r.idx + 1}</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {r.matches.map((m, mi) => (
                      <div key={mi} className="flex items-center justify-between rounded-lg border p-3">
                        <div className="truncate">
                          <span className="font-medium">{nameOrPlaceholder(pairs, m.home)}</span> vs {" "}
                          <span className="font-medium">{nameOrPlaceholder(pairs, m.away)}</span>
                        </div>
                        <div className="tabular-nums font-semibold">
                          {m.homeScore}-{m.awayScore}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Tips */}
        <div className="text-xs text-slate-500">
          Tip: After round 3, the schedule repeats automatically with the same two-match pattern each round.
        </div>
      </div>
    </div>
  );
}
