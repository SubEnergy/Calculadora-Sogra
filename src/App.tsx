import React, { useState, useEffect, useRef } from "react";
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Plus, 
  Copy, 
  Trash2, 
  Share2, 
  Volume2, 
  VolumeX, 
  Check
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import priscilaPhoto from "./assets/images/20230422_183705.jpg";

interface Lap {
  id: number;
  time: string;
  timestamp: string;
}

export default function App() {
  // Timer State
  const [time, setTime] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [laps, setLaps] = useState<Lap[]>([]);
  
  // Sound starts OFF by default. Requires explicit human action to turn on.
  const [soundEnabled, setSoundEnabled] = useState(false);
  
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Refs for high-precision stopwatch tracking
  const startTimeRef = useRef<number>(0);
  const elapsedTimeRef = useRef<number>(0);
  const animationFrameRef = useRef<number | null>(null);

  // Load cached logs from localStorage on mount
  useEffect(() => {
    const savedLaps = localStorage.getItem("prisci_laps_v2");
    if (savedLaps) {
      try {
        setLaps(JSON.parse(savedLaps));
      } catch (e) {
        console.error("Erro ao carregar registros rápidos:", e);
      }
    }
  }, []);

  // Save to localStorage helper
  const saveLapsToStorage = (newLaps: Lap[]) => {
    localStorage.setItem("prisci_laps_v2", JSON.stringify(newLaps));
  };

  // Tactile sound engine using Web Audio API for precise click & success audio responses
  const playTactileSound = (type: "click" | "tick" | "success" | "clear") => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      if (type === "click") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(450, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.06);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.06);
      } else if (type === "tick") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(800, ctx.currentTime);
        gain.gain.setValueAtTime(0.02, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.015);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.015);
      } else if (type === "success") {
        const now = ctx.currentTime;
        const freqs = [440, 554.37, 659.25, 880]; // A4, C#5, E5, A5 arpeggio
        freqs.forEach((freq, index) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + index * 0.05);
          gain.gain.setValueAtTime(0.06, now + index * 0.05);
          gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.05 + 0.12);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + index * 0.05);
          osc.stop(now + index * 0.05 + 0.12);
        });
      } else if (type === "clear") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(260, ctx.currentTime);
        osc.frequency.setValueAtTime(130, ctx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      }
    } catch (e) {
      console.warn("AudioContext failed to start:", e);
    }
  };

  // Animation frame loop using high-resolution system timestamps
  const tick = () => {
    const elapsed = Date.now() - startTimeRef.current;
    setTime(elapsed);
    
    // Play light sound on each full second change
    const currentSec = Math.floor(elapsed / 1000);
    const lastSec = Math.floor(elapsedTimeRef.current / 1000);
    if (currentSec !== lastSec && soundEnabled) {
      playTactileSound("tick");
    }
    
    elapsedTimeRef.current = elapsed;
    animationFrameRef.current = requestAnimationFrame(tick);
  };

  const startTimer = () => {
    setIsRunning(true);
    startTimeRef.current = Date.now() - elapsedTimeRef.current;
    animationFrameRef.current = requestAnimationFrame(tick);
    playTactileSound("click");
  };

  const stopTimer = () => {
    setIsRunning(false);
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    elapsedTimeRef.current = time;
    playTactileSound("click");
  };

  const toggleTimer = () => {
    if (isRunning) {
      stopTimer();
    } else {
      startTimer();
    }
  };

  const resetTimer = () => {
    stopTimer();
    elapsedTimeRef.current = 0;
    setTime(0);
    playTactileSound("clear");
    triggerToast("Tempo zerado");
  };

  const recordLap = () => {
    if (time === 0) return;
    
    const formattedSeconds = (time / 1000).toFixed(3);
    const dateObj = new Date();
    const formattedTime = dateObj.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    const newLap: Lap = {
      id: laps.length + 1,
      time: formattedSeconds,
      timestamp: formattedTime
    };

    const updatedLaps = [newLap, ...laps];
    setLaps(updatedLaps);
    saveLapsToStorage(updatedLaps);
    playTactileSound("success");
    triggerToast(`Registro ${newLap.id} marcado`);
  };

  const clearLaps = () => {
    setLaps([]);
    localStorage.removeItem("prisci_laps_v2");
    playTactileSound("clear");
    triggerToast("Registros limpos");
  };

  // Clipboard share output formatted specifically for clinical logs (clean and professional)
  const copyLapsToClipboard = () => {
    if (laps.length === 0) {
      triggerToast("Nenhum registro para copiar");
      return;
    }

    let textStr = `📋 *Prisci-crômetro* - Registros de Tempo\n`;
    textStr += `Dona Priscila\n\n`;
    
    laps.forEach(lap => {
      textStr += `• Registro #${lap.id}: ${lap.time.replace(".", ",")}s (${lap.timestamp})\n`;
    });

    if (navigator.clipboard) {
      navigator.clipboard.writeText(textStr)
        .then(() => triggerToast("Copiado para o WhatsApp"))
        .catch(() => fallbackCopy(textStr));
    } else {
      fallbackCopy(textStr);
    }
  };

  const fallbackCopy = (text: string) => {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand("copy");
      triggerToast("Copiado para o WhatsApp");
    } catch (e) {
      triggerToast("Erro ao copiar");
    }
    document.body.removeChild(area);
  };

  const shareToWhatsApp = () => {
    if (laps.length === 0) {
      triggerToast("Nenhum registro para compartilhar");
      return;
    }
    let textStr = `📋 *Prisci-crômetro* - Testes da Priscila\n\n`;
    laps.forEach(lap => {
      textStr += `Registro #${lap.id}: ${lap.time.replace(".", ",")}s às ${lap.timestamp}\n`;
    });
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(textStr)}`;
    window.open(url, "_blank");
  };

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setShowToast(true);
    setTimeout(() => {
      setShowToast(false);
    }, 2200);
  };

  // System visibility handler to avoid stopwatch pausing/drifting of intervals
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden && isRunning) {
        // Recalibrate start time
        startTimeRef.current = Date.now() - elapsedTimeRef.current;
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isRunning]);

  // Calculations for display format
  const secondsInt = Math.floor(time / 1000);
  const millisecondsStr = String(Math.floor(time % 1000)).padStart(3, "0");

  return (
    <div className="bg-slate-950 text-slate-100 min-h-screen font-sans flex flex-col justify-between items-center select-none overflow-x-hidden p-4 md:p-6 relative selection:bg-teal-500 selection:text-slate-950 -webkit-tap-highlight-color-transparent">
      
      {/* Background soft glowing lights utilizing psychological blue/cyan and complementary lavender */}
      <div className="absolute top-[-15%] left-[50%] translate-x-[-50%] w-[320px] md:w-[500px] h-[320px] bg-sky-500/10 blur-[130px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[10%] right-[-10%] w-[250px] h-[250px] bg-teal-500/5 blur-[120px] rounded-full pointer-events-none" />

      {/* Top Action Header Bar with Sound control and Reset buttons (Apple style) */}
      <div className="w-full max-w-sm flex justify-between items-center z-20 px-2 pt-2">
        {/* Apple style Top-Left ONLY icon sound button. Starts OFF by default. */}
        <button 
          onClick={() => {
            setSoundEnabled(!soundEnabled);
            // Plays immediate click audio feedback upon activation
            if (!soundEnabled) {
              setTimeout(() => playTactileSound("click"), 50);
            }
          }}
          className={`w-9 h-9 flex items-center justify-center rounded-full border transition-all duration-300 ${
            soundEnabled 
              ? "bg-teal-950/40 border-teal-800/40 text-teal-400 shadow-[0_0_10px_rgba(20,184,166,0.15)]" 
              : "bg-slate-900/50 border-slate-800/50 text-slate-500 hover:text-slate-300"
          }`}
          title={soundEnabled ? "Desativar sons" : "Ativar sons"}
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4 stroke-[2]" />
          ) : (
            <VolumeX className="w-4 h-4 stroke-[2]" />
          )}
        </button>

        {/* Elegant Minimalist Top-Right connection indicator or clean state label */}
        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 tracking-widest uppercase font-medium">
          <span className={`w-1.5 h-1.5 rounded-full ${isRunning ? "bg-teal-400 animate-pulse" : "bg-slate-600"}`} />
          <span>Cronômetro</span>
        </div>
      </div>

      {/* Header Profile Info (Apple Elegant Design) */}
      <header className="w-full max-w-md text-center pt-2 pb-1 z-10 flex flex-col items-center">
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-0.5 font-display bg-gradient-to-r from-slate-100 via-white to-sky-100 bg-clip-text text-transparent">
          Prisci-crômetro
        </h1>
        <p className="text-slate-400 text-xs font-medium tracking-wide">
          O cronômetro da Priscila
        </p>
      </header>

      {/* Main stopwatch dashboard body */}
      <main className="w-full max-w-md flex flex-col items-center justify-center flex-grow py-2 md:py-4 z-10">
        
        {/* Sogra Photo display - luxury circular physical ring frame placeholder with double concentric rim (moldura redonda) */}
        <div className="relative mb-6 select-none flex justify-center items-center">
          <motion.div 
            whileHover={{ scale: 1.05 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            className={`rounded-full p-1 transition-all duration-500 ${
              isRunning 
                ? "bg-gradient-to-tr from-teal-400 via-cyan-400 to-emerald-400 shadow-[0_0_20px_rgba(45,212,191,0.45)] ring-4 ring-teal-500/20" 
                : "bg-slate-800 shadow-[0_0_15px_rgba(30,41,59,0.35)] ring-4 ring-slate-800/10"
            }`}
          >
            {/* Round metal outer frame bezel simulating a solid polished metallic clock/chrono border */}
            <div className={`w-28 h-28 md:w-32 md:h-32 rounded-full p-1.5 bg-gradient-to-tr ${
              isRunning ? "from-teal-800 via-slate-900 to-cyan-800" : "from-slate-700 via-slate-900 to-slate-800"
            } flex items-center justify-center relative shadow-inner`}>
              {/* Inner dark matte shadow bezel */}
              <div className="w-full h-full rounded-full p-1 bg-slate-950 flex items-center justify-center relative overflow-hidden">
                {/* Her photo, perfectly rounded and filling the frame */}
                <img 
                  src={priscilaPhoto} 
                  alt="Priscila" 
                  className="w-full h-full object-cover rounded-full select-none"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </motion.div>
        </div>

        {/* Minimalist precise timer numbers format (Clean Apple Watch style font spacing, zero-dot-disabled) */}
        <div id="chrono-display-holder" className="text-center w-full my-2">
          <div 
            className="flex items-baseline justify-center tracking-tight text-white select-all font-sans" 
            style={{ 
              fontFamily: "'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif",
              fontFeatureSettings: '"zero" 0',
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {/* Perfect thin numbers font rendering */}
            <span className="text-7xl md:text-8xl font-light text-white/95">
              {secondsInt.toLocaleString("pt-BR")}
            </span>
            
            {/* Clean minimalist decimal marker */}
            <span className="text-slate-600 text-4xl md:text-5xl mx-0.5 select-none font-light">.</span>
            
            {/* Compact small miliseconds representation */}
            <span className="text-2xl md:text-3xl font-light text-slate-400 w-16 md:w-20 text-left">
              {millisecondsStr}
            </span>
          </div>
        </div>

        {/* Apple style tactile control trigger buttons (Flat clean slate/teal UI) */}
        <div className="grid grid-cols-3 gap-2.5 w-full px-2 max-w-sm my-4">
          
          {/* Action 1: Zerar */}
          <button 
            id="btn-reset" 
            onClick={resetTimer}
            className="flex flex-col items-center justify-center py-3 bg-slate-900/50 hover:bg-slate-900 text-red-400 border border-slate-900 hover:border-slate-800 rounded-xl transition-all duration-155 active:scale-95 cursor-pointer"
          >
            <RotateCcw className="w-5 h-5 mb-1.5 text-slate-400 hover:text-red-450 transition-colors" />
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Zerar</span>
          </button>

          {/* Action 2: Marcador / Registrar */}
          <button 
            id="btn-lap" 
            onClick={recordLap}
            disabled={time === 0}
            className={`flex flex-col items-center justify-center py-3 border rounded-xl transition-all duration-155 active:scale-95 ${
              time === 0 
                ? "bg-slate-950/20 text-slate-700 border-slate-950 opacity-40 cursor-not-allowed" 
                : "bg-slate-900/50 hover:bg-slate-900 text-slate-200 border-slate-900 hover:border-slate-800 cursor-pointer"
            }`}
          >
            <Plus className={`w-5 h-5 mb-1.5 transition-transform duration-200 ${time > 0 ? "text-teal-400 scale-110" : "text-slate-600"}`} />
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Marcar</span>
          </button>

          {/* Action 3: Iniciar / Pausar (Premium control UI) */}
          <button 
            id="btn-toggle" 
            onClick={toggleTimer}
            className={`flex flex-col items-center justify-center py-3 border rounded-xl transition-all duration-155 active:scale-95 cursor-pointer ${
              isRunning 
                ? "bg-amber-950/20 hover:bg-amber-950/40 text-amber-400 border-amber-900/50" 
                : "bg-teal-950/20 hover:bg-teal-950/40 text-teal-400 border-teal-900/50"
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-5 h-5 mb-1.5 text-amber-400" />
                <span className="text-[9px] font-bold uppercase tracking-wider">Pausar</span>
              </>
            ) : (
              <>
                <Play className="w-5 h-5 mb-1.5 text-teal-400" />
                <span className="text-[9px] font-bold uppercase tracking-wider">
                  {time > 0 ? "Retomar" : "Iniciar"}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Registered Laps list dashboard */}
        <div className="w-full max-w-sm flex flex-col bg-slate-900/20 border border-slate-900 rounded-2xl overflow-hidden h-48 shadow-xl relative mt-2">
          
          <div className="flex justify-between items-center px-3 py-2 border-b border-slate-900/80 bg-slate-900/70 backdrop-blur-md sticky top-0 z-10 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
                Tempos Registrados
              </span>
              {laps.length > 0 && (
                <span className="bg-slate-800 text-slate-300 text-[9px] px-1.5 py-0.2 rounded-full font-bold">
                  {laps.length}
                </span>
              )}
            </div>
            
            {/* Minimalist actions */}
            <div className="flex items-center gap-2">
              {laps.length > 0 && (
                <>
                  <button 
                    onClick={copyLapsToClipboard}
                    className="text-slate-400 hover:text-teal-400 flex items-center gap-1 active:scale-90 transition-transform p-1 cursor-pointer"
                    title="Copiar lista"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button 
                    onClick={shareToWhatsApp}
                    className="text-slate-400 hover:text-teal-400 flex items-center gap-1 active:scale-90 transition-transform p-1 cursor-pointer"
                    title="Enviar WhatsApp"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                  <button 
                    onClick={clearLaps}
                    className="text-slate-500 hover:text-red-400 flex items-center gap-1 active:scale-90 transition-transform p-1 cursor-pointer"
                    title="Limpar todos"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
          
          {/* Scroll container */}
          <div id="laps-scroller" className="flex-grow overflow-y-auto p-2.5 space-y-1.5 no-scrollbar scroll-smooth">
            <AnimatePresence initial={false}>
              {laps.length === 0 ? (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center py-10 text-slate-600 italic text-center text-xs w-full"
                >
                  <p>Nenhum registro marcado ainda.</p>
                </motion.div>
              ) : (
                laps.map((lap) => (
                  <motion.div 
                    key={lap.id}
                    initial={{ opacity: 0, y: -8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                    className="flex justify-between items-center bg-slate-950/50 border border-slate-900/60 px-3 py-2 rounded-xl"
                  >
                    <div className="flex flex-col items-start">
                      <span className="text-[8px] font-extrabold text-slate-500 tracking-wider">
                        REGISTRO {lap.id}
                      </span>
                      <span className="text-[8px] text-slate-600">
                        {lap.timestamp}
                      </span>
                    </div>

                    <div 
                      className="flex items-baseline text-slate-200 text-base font-bold font-sans" 
                      style={{ 
                        fontFamily: "'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif",
                        fontFeatureSettings: '"zero" 0',
                        fontVariantNumeric: 'tabular-nums'
                      }}
                    >
                      <span>{lap.time.split(".")[0]}</span>
                      <span className="text-slate-600 text-xs">,</span>
                      <span className="text-xs text-slate-400">{lap.time.split(".")[1] || "000"}</span>
                      <span className="text-[8px] text-slate-600 ml-0.5 font-normal">seg</span>
                    </div>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </div>

      </main>

      {/* Toast Notification & Footer */}
      <footer className="w-full text-center pb-1 z-10 flex flex-col items-center">
        {/* Toast Feedback */}
        <div className="h-8 flex items-center justify-center relative mb-1 w-full">
          <AnimatePresence>
            {showToast && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="bg-slate-900 border border-slate-800 text-teal-400 font-semibold px-4 py-1.5 rounded-full text-[11px] shadow-lg flex items-center gap-1"
              >
                <Check className="w-3 h-3 text-teal-400 stroke-[3]" />
                <span>{toastMessage}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <p className="text-[9px] text-slate-600 font-medium tracking-widest uppercase">
          Feito com carinho para a Sogra Priscila
        </p>
      </footer>
    </div>
  );
}
