"use client";

import { useEffect, useRef, useState } from "react";

type Orb = {
    id: number;
    x: number; // percent 0-100
    y: number; // px
    size: number; // px
    speed: number; // px per tick
    kind: "good" | "bad";
};

export default function CatchVibes() {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [playerX, setPlayerX] = useState<number>(50); // percent
    const [orbs, setOrbs] = useState<Orb[]>([]);
    const [score, setScore] = useState<number>(0);
    const [running, setRunning] = useState<boolean>(true);
    const [timeLeft, setTimeLeft] = useState<number>(45);
    const [missed, setMissed] = useState<number>(0);
    const [musicOn, setMusicOn] = useState<boolean>(false);

    const nextOrbId = useRef<number>(1);
    const keys = useRef<Record<string, boolean>>({});
    const audioCtxRef = useRef<AudioContext | null>(null);
    const oscRef = useRef<OscillatorNode | null>(null);
    const gainRef = useRef<GainNode | null>(null);

    // spawn orbs
    useEffect(() => {
        if (!running) return;
        const spawn = setInterval(() => {
            const kind = Math.random() < 0.15 ? "bad" : "good"; // 15% bad
            const size = kind === "bad" ? 26 + Math.random() * 14 : 24 + Math.random() * 20;
            const speed = 1 + Math.random() * 2.5 + (kind === "bad" ? 0.5 : 0);
            const x = 6 + Math.random() * 88; // percent
            const orb: Orb = {
                id: nextOrbId.current++,
                x,
                y: -40,
                size,
                speed,
                kind: kind as "good" | "bad",
            };
            setOrbs((s) => [...s, orb]);
        }, 700);
        return () => clearInterval(spawn);
    }, [running]);

    // game loop
    useEffect(() => {
        if (!running) return;
        const tick = setInterval(() => {
            setOrbs((prev) => {
                if (!containerRef.current) return prev;
                const height = containerRef.current.clientHeight;
                const playerPx = (playerX / 100) * containerRef.current.clientWidth;
                const playerSize = 48;

                const next = prev
                    .map((o) => ({ ...o, y: o.y + o.speed }))
                    .filter((o) => {
                        // check catch
                        const orbPxX = (o.x / 100) * containerRef.current!.clientWidth;
                        const orbPxY = o.y;
                        const collided =
                            orbPxY + o.size >= height - playerSize / 2 &&
                            Math.abs(orbPxX - playerPx) < (o.size + playerSize) / 2;
                        if (collided) {
                            if (o.kind === "good") setScore((s) => s + 10);
                            else setScore((s) => s - 10);
                            return false; // remove
                        }

                        // missed (fell past bottom)
                        if (o.y > height + 40) {
                            if (o.kind === "good") {
                                setScore((s) => s - 5);
                                setMissed((m) => m + 1);
                            }
                            return false;
                        }

                        return true;
                    });
                return next;
            });

            // player movement
            setPlayerX((x) => {
                const move = keys.current["ArrowLeft"] || keys.current["a"] ? -1 : 0;
                const moveR = keys.current["ArrowRight"] || keys.current["d"] ? 1 : 0;
                const delta = move + moveR;
                const speed = 0.8; // percent per tick
                let nx = x + delta * speed;
                if (nx < 3) nx = 3;
                if (nx > 97) nx = 97;
                return nx;
            });
        }, 20);
        return () => clearInterval(tick);
    }, [running, playerX]);

    // keyboard listeners
    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            const k = e.key;
            keys.current[k] = true;
        };
        const up = (e: KeyboardEvent) => {
            const k = e.key;
            keys.current[k] = false;
        };
        window.addEventListener("keydown", down);
        window.addEventListener("keyup", up);
        return () => {
            window.removeEventListener("keydown", down);
            window.removeEventListener("keyup", up);
        };
    }, []);

    // timer
    useEffect(() => {
        if (!running) return;
        if (timeLeft <= 0) {
            setRunning(false);
            return;
        }
        const t = setInterval(() => setTimeLeft((s) => s - 1), 1000);
        return () => clearInterval(t);
    }, [running, timeLeft]);

    // simple WebAudio ambient synth
    useEffect(() => {
        if (!musicOn) {
            if (audioCtxRef.current) {
                gainRef.current?.gain.linearRampToValueAtTime(0, audioCtxRef.current.currentTime + 0.3);
                setTimeout(() => {
                    try {
                        oscRef.current?.stop();
                        audioCtxRef.current?.close();
                    } catch { }
                    oscRef.current = null;
                    gainRef.current = null;
                    audioCtxRef.current = null;
                }, 400);
            }
            return;
        }

        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioCtxRef.current = ctx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = 110; // deep
        gain.gain.value = 0.02;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        oscRef.current = osc;
        gainRef.current = gain;

        // subtle LFO
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.15;
        lfo.type = "sine";
        lfoGain.gain.value = 12;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start();

        return () => {
            try {
                lfo.stop();
            } catch { }
        };
    }, [musicOn]);

    const resetGame = () => {
        setOrbs([]);
        setScore(0);
        setTimeLeft(45);
        setMissed(0);
        setRunning(true);
        setPlayerX(50);
    };

    const playPauseMusic = () => setMusicOn((m) => !m);

    const gameOver = !running && timeLeft <= 0;

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-purple-100 to-indigo-50 p-6">
            <div className="w-full max-w-4xl">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-2xl font-extrabold">Catch the Vibes 🎵</h2>
                    <div className="flex gap-3 items-center">
                        <div className="px-3 py-1 rounded bg-white/80 shadow-sm">
                            <span className="font-mono">Score:</span>{" "}
                            <span className="font-bold">{score}</span>
                        </div>
                        <div className="px-3 py-1 rounded bg-white/80 shadow-sm">
                            <span className="font-mono">Time:</span>{" "}
                            <span className="font-bold">{timeLeft}s</span>
                        </div>
                        <button
                            onClick={playPauseMusic}
                            className="px-3 py-1 rounded bg-indigo-600 text-white hover:bg-indigo-500"
                        >
                            {musicOn ? "Music: On" : "Music: Off"}
                        </button>
                    </div>
                </div>

                <div
                    ref={containerRef}
                    className="relative h-96 w-full overflow-hidden rounded-2xl bg-gradient-to-b from-white to-sky-50 border border-white/60 shadow-lg"
                >
                    {/* Orbs */}
                    {orbs.map((o) => {
                        const left = `calc(${o.x}% - ${o.size / 2}px)`;
                        const top = `${o.y}px`;
                        const bg = o.kind === "good" ? "bg-gradient-to-br from-rose-300 via-yellow-200 to-green-300" : "bg-red-800";
                        const style: React.CSSProperties = {
                            left,
                            top,
                            width: `${o.size}px`,
                            height: `${o.size}px`,
                        };
                        return (
                            <div
                                key={o.id}
                                style={style}
                                className={`absolute rounded-full flex items-center justify-center text-sm text-white drop-shadow-md ${o.kind === "good" ? "ring-2 ring-white/40" : "ring-1 ring-black/30"
                                    } ${o.kind === "good" ? "animate-bounce-slow" : ""} ${bg}`}
                            >
                                {o.kind === "good" ? "✨" : "☠️"}
                            </div>
                        );
                    })}

                    {/* Player */}
                    <div
                        className="absolute bottom-4 transform -translate-x-1/2"
                        style={{ left: `${playerX}%` }}
                    >
                        <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center text-2xl shadow-lg ring-1 ring-black/10">
                            😎
                        </div>
                    </div>

                    {/* Overlay messages */}
                    {!running && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                            <div className="bg-white/95 rounded-xl p-8 text-center w-80">
                                <h3 className="text-xl font-bold mb-2">Game Over</h3>
                                <p className="mb-4">Final score: <span className="font-bold">{score}</span></p>
                                <div className="flex gap-3 justify-center">
                                    <button
                                        onClick={resetGame}
                                        className="px-4 py-2 rounded bg-indigo-600 text-white"
                                    >
                                        Play Again
                                    </button>
                                    <a
                                        href="/"
                                        className="px-4 py-2 rounded border border-gray-200"
                                    >
                                        Home
                                    </a>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="mt-4 text-sm text-zinc-600">
                    <p>Controls: A/D or ←/→ to move. Catch ✨ for +10, miss a ✨ for -5. Catch ☠️ and lose -10.</p>
                </div>
            </div>
            <style jsx>{`
        .animate-bounce-slow {
          animation: float 3s ease-in-out infinite;
        }
        @keyframes float {
          0% { transform: translateY(0px); }
          50% { transform: translateY(-8px); }
          100% { transform: translateY(0px); }
        }
      `}</style>
        </div>
    );
}
