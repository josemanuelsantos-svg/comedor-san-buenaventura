import React, { useState, useEffect, useMemo, useRef } from "https://esm.sh/react@18.2.0";
import ReactDOM from "https://esm.sh/react-dom@18.2.0";
import * as LucideReact from "https://esm.sh/lucide-react@0.344.0";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
  getAuth, 
  signInAnonymously,
  onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { 
  getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, setDoc, getDoc, updateDoc, deleteDoc, onSnapshot, query, where, 
  limit, orderBy, getDocs, addDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const {
  Users, CheckCircle, ChefHat, School, ArrowLeft,
  Calendar, UtensilsCrossed, Ticket, History,
  Lock, AlertCircle, Salad, Bot, BookOpen, Plus, Minus, Trash2,
  RefreshCw, WifiOff, ShieldCheck, Link2, HelpCircle, X,
  Shapes, Backpack, Info, Edit3, UserX, AlertTriangle, UserCheck, Printer,
  Settings, Download, Moon, Sun, FileSpreadsheet, Eye, ClipboardCheck, ChevronRight,
  Bookmark, ChevronDown, ChevronUp, RotateCcw, Award, Activity, Music, Smile,
  Baby, GraduationCap, Check, Send, Zap, ShieldAlert, Sparkles, ExternalLink,
  Search, Filter, Copy, Maximize2, Minimize2, Monitor
} = LucideReact;

// --- CONFIGURACIÓN DE FIREBASE ---
const firebaseConfig = {
  apiKey: "AIzaSyBlgbaGrSIjdaqXI0SVbZgdim5z8uNzBxs",
  authDomain: "comedorcsb.firebaseapp.com",
  projectId: "comedorcsb",
  storageBucket: "comedorcsb.firebasestorage.app",
  messagingSenderId: "310874789678",
  appId: "1:310874789678:web:65442102af5aec75bd0cbf",
  measurementId: "G-CDLDNM330N"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
let db;
try {
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
} catch (e) {
  db = getFirestore(app);
}

// Configuración de Robótica para Primaria:
// Martes (2) y Jueves (4) — 11 niños en total:
// 3 de 4ºA, 2 de 4ºC, 3 de 5ºC, 2 de 6ºA y 1 de 6ºC.
// Van a Robótica y comen más tarde en el comedor (contados en el total por los tutores).
const ROBOTICA_CONFIG = {
  dias: [2, 4], // Martes (2) y Jueves (4)
  total: 11,
  desglose: [
    { etapa: "Primaria", curso: "4º", letra: "A", clase: "4º A", cantidad: 3 },
    { etapa: "Primaria", curso: "4º", letra: "C", clase: "4º C", cantidad: 2 },
    { etapa: "Primaria", curso: "5º", letra: "C", clase: "5º C", cantidad: 3 },
    { etapa: "Primaria", curso: "6º", letra: "A", clase: "6º A", cantidad: 2 },
    { etapa: "Primaria", curso: "6º", letra: "C", clase: "6º C", cantidad: 1 },
  ],
  mapa: {
    "4º_A": 3,
    "4º_C": 2,
    "5º_C": 3,
    "6º_A": 2,
    "6º_C": 1
  }
};

const getRoboticaDayInfo = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr + "T12:00:00");
  const day = d.getDay();
  if (day === 2 || day === 4) {
    return {
      isRoboticaDay: true,
      dayNumber: day,
      dayName: day === 2 ? "Martes" : "Jueves",
      total: ROBOTICA_CONFIG.total,
      desglose: ROBOTICA_CONFIG.desglose,
      mapa: ROBOTICA_CONFIG.mapa
    };
  }
  return null;
};

// Configuración por defecto (modificable en el panel de Settings)
const DEFAULT_SETTINGS = {
  maxComensales: 35,
  letras: ["A", "B", "C"],
  cursosInfantil: ["1º", "2º", "3º"],
  cursosPrimaria: ["1º", "2º", "3º", "4º", "5º", "6º"],
  menuUrl: "https://drive.google.com/file/d/1VJPKG-rAouCZ-VM1wiFigqdDh3iJ3S61/view?usp=drive_link",
  incidenciasUrl: "https://comedorcsb-incidencias.vercel.app/",
  actividades: [
    {
      id: "catequesis",
      nombre: "Catequesis",
      etapa: "Primaria",
      cursos: ["3º", "4º"],
      // Mapeo de días de la semana (1 = Lunes, 2 = Martes)
      schedule: { "3º": [2], "4º": [1] },
      icon: "BookOpen"
    },
    {
      id: "robotica",
      nombre: "Robótica",
      etapa: "Primaria",
      cursos: ["4º", "5º", "6º"],
      schedule: {
        "4º": [2, 4],
        "5º": [2, 4],
        "6º": [2, 4]
      },
      icon: "Bot"
    }
  ]
};

const getLocalISODate = (d = new Date()) => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

// Convertir enlace de Google Drive (/view) a visor embebido (/preview)
const getDrivePreviewUrl = (url) => {
  if (!url) return "";
  const match = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (match && match[1]) {
    return `https://drive.google.com/file/d/${match[1]}/preview`;
  }
  return url;
};

// Feedback háptico sutil en dispositivos móviles compatibles
const triggerHaptic = (pattern = 10) => {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch (e) {}
};

// Copiar texto al portapapeles con fallback compatible
const copyTextToClipboard = async (text) => {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    return true;
  } catch (e) {
    return false;
  }
};

// Helper desacoplado para detectar Easter Eggs Bíblicos
const checkEasterEgg = (fijos, tickets, profesorSeQueda) => {
  if (!profesorSeQueda) return null;
  const f = Number(fijos) || 0;
  const t = Number(tickets) || 0;

  if (f === 3 && t === 16) {
    return {
      titulo: "Juan 3:16",
      cita: "«Porque de tal manera amó Dios al mundo, que ha dado a su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna.»",
      mensaje: "Enhorabuena, sigue los pasos de tu líder."
    };
  }
  if (f === 12 && t === 7) {
    return {
      titulo: "La Multiplicación",
      cita: "«Tomó los siete panes y los peces, y dando gracias, los partió y dio a sus discípulos, y los discípulos a la multitud. Y comieron todos, y se saciaron; y recogieron siete canastas llenas de pedazos que sobraron.» (Mateo 15:36-37)",
      mensaje: "Enhorabuena, sigue los pasos de tu líder."
    };
  }
  if (f === 7 && t === 7) {
    return {
      titulo: "Mateo 18:22",
      cita: "«Jesús le dijo: No te digo hasta siete, sino aun hasta setenta veces siete.»",
      mensaje: "Enhorabuena, sigue los pasos de tu líder."
    };
  }
  if (f === 23 && t === 1) {
    return {
      titulo: "Salmo 23:1",
      cita: "«El Señor es mi pastor; nada me faltará. En lugares de delicados pastos me hará descansar, junto a aguas de reposo me pastoreará.»",
      mensaje: "Enhorabuena, sigue los pasos de tu líder."
    };
  }
  return null;
};

// Helper para calcular y guardar agregaciones diarias de totales (Mejora 3)
const updateDailyTotals = async (db, date) => {
  try {
    const q = query(
      collection(db, "registros_diarios"),
      where("fecha", "==", date)
    );
    const snap = await getDocs(q);
    
    let totInf = 0;
    let totPri = 0;
    let totTickets = 0;
    let totalDietas = 0;
    let totalAusencias = 0;
    const clasesRegistradas = [];
    
    snap.forEach(doc => {
      const r = doc.data();
      const fijos = Number(r.fijos) || 0;
      const tickets = Number(r.tickets) || 0;
      const t = fijos + tickets;
      
      totTickets += tickets;
      if (r.etapa === "Infantil") {
        totInf += t;
      } else {
        totPri += t;
      }
      
      if (r.especiales) {
        totalDietas += r.especiales.length;
      }
      if (r.ausencias && typeof r.ausencias === "string" && r.ausencias.trim().length > 0) {
        totalAusencias++;
      }
      
      clasesRegistradas.push(`${r.etapa}_${r.curso}_${r.letra}`);
    });
    
    await setDoc(doc(db, "totales_diarios", date), {
      fecha: date,
      totInf,
      totPri,
      total: totInf + totPri,
      totTickets,
      totalDietas,
      totalAusencias,
      clasesRegistradas,
      lastUpdated: Date.now()
    }, { merge: true });
    
    console.log("Totales diarios actualizados para:", date);
  } catch (err) {
    console.error("Error al actualizar totales diarios:", err);
  }
};

const DEFAULT_DEMO_USERS = {
  "admin@sanbuenaventura.es": {
    email: "admin@sanbuenaventura.es",
    displayName: "Dirección / Administrador",
    rol: "admin",
    gruposAsignados: []
  },
  "cocina@sanbuenaventura.es": {
    email: "cocina@sanbuenaventura.es",
    displayName: "Responsable Cocina",
    rol: "kitchen",
    gruposAsignados: []
  },
  "profesor.infantil@sanbuenaventura.es": {
    email: "profesor.infantil@sanbuenaventura.es",
    displayName: "Dña. Carmen López (Infantil)",
    rol: "teacher",
    gruposAsignados: ["Infantil_1º_A", "Infantil_1º_B", "Infantil_2º_A", "Infantil_2º_B", "Infantil_3º_A", "Infantil_3º_B", "Infantil_3º_C"]
  },
  "profesor.primaria@sanbuenaventura.es": {
    email: "profesor.primaria@sanbuenaventura.es",
    displayName: "D. Carlos Gómez (Primaria)",
    rol: "teacher",
    gruposAsignados: [
      "Primaria_1º_A", "Primaria_1º_B", "Primaria_1º_C", "Primaria_2º_A", "Primaria_2º_B", "Primaria_2º_C",
      "Primaria_3º_A", "Primaria_3º_B", "Primaria_3º_C", "Primaria_4º_A", "Primaria_4º_B", "Primaria_4º_C",
      "Primaria_5º_A", "Primaria_5º_B", "Primaria_5º_C", "Primaria_6º_A", "Primaria_6º_B", "Primaria_6º_C"
    ]
  }
};

const logAuditEvent = async (params) => {
  try {
    const auditRef = collection(db, "audit_logs");
    await addDoc(auditRef, {
      ...params,
      timestamp: new Date().toISOString(),
      serverTimestamp: serverTimestamp()
    });
  } catch (e) {
    console.warn("Audit log error:", e);
  }
};

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary capturó un error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 p-6 rounded-2xl text-center space-y-4 my-6">
          <div className="text-red-600 dark:text-red-400 font-black text-lg">
            ⚠️ Ha ocurrido un problema al mostrar esta vista
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {this.state.error?.message || "Error inesperado al renderizar el contenido."}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs transition-colors shadow-sm"
          >
            Reintentar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Componente principal de la App
export default function App() {
  const [currentUser, setCurrentUser] = useState({
    uid: "profesor_aula",
    displayName: "Profesor/a",
    rol: "admin",
    gruposAsignados: []
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [view, setView] = useState("teacher"); // "teacher" | "admin" | "settings"
  const [settingsInitialTab, setSettingsInitialTab] = useState("roster"); // "roster" | "general" | "activities"
  const [registros, setRegistros] = useState([]);
  const [selectedDate, setSelectedDate] = useState(getLocalISODate());
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showMenuModal, setShowMenuModal] = useState(false);
  const [pendingClassTarget, setPendingClassTarget] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  
  // Toasts Notificaciones
  const [toasts, setToasts] = useState([]);

  // Configuración cargada de LocalStorage o por defecto
  const [appSettings, setAppSettings] = useState(() => {
    const saved = localStorage.getItem("comedor_settings");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return { ...DEFAULT_SETTINGS, ...parsed };
      } catch (e) {
        return DEFAULT_SETTINGS;
      }
    }
    return DEFAULT_SETTINGS;
  });

  // Modo Oscuro
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem("comedor_theme");
    return saved === "dark" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
  });

  const showToast = (message, type = "info") => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  };

  // Sincronizar tema
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("comedor_theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("comedor_theme", "light");
    }
  }, [darkMode]);

  // Monitorizar conectividad de red
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showToast("Conexión restablecida con éxito.", "success");
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast("Sin conexión a Internet. Modo local activo.", "warning");
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Autenticación fluida y transparente en segundo plano
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setCurrentUser(user);
      } else {
        signInAnonymously(auth).catch((err) => {
          console.warn("Auth transparente:", err.code);
        });
      }
    });
    return () => unsubscribe();
  }, [auth]);

  // Sincronizar configuraciones generales desde Firestore
  useEffect(() => {
    const docRef = doc(db, "configuracion", "general");
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const merged = { ...DEFAULT_SETTINGS, ...data };
        setAppSettings(merged);
        localStorage.setItem("comedor_settings", JSON.stringify(merged));
      }
    }, (err) => {
      console.error("Error al cargar configuración desde Firestore:", err);
    });
    return () => unsubscribe();
  }, [db]);

  // Escuchar Firestore en tiempo real para la fecha seleccionada con limpieza atómica
  useEffect(() => {
    setLoadingData(true);
    setDataError(null);
    setRegistros([]); // Limpieza inmediata antes de consultar la nueva fecha
    
    const targetDate = view === "teacher" ? getLocalISODate() : selectedDate; 
    
    const q = query(
      collection(db, "registros_diarios"), 
      where("fecha", "==", targetDate)
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setRegistros(data);
      setLoadingData(false);
      setDataError(null);
    }, (err) => {
      console.error("Data Error:", err);
      setLoadingData(false);
      setDataError("Error al cargar los datos de Firestore. Comprueba la conexión.");
      showToast("Error al sincronizar con el servidor.", "error");
    });
    return () => unsubscribe();
  }, [selectedDate, view, db]);

  const saveSettings = async (newSettings) => {
    setAppSettings(newSettings);
    localStorage.setItem("comedor_settings", JSON.stringify(newSettings));
    try {
      await setDoc(doc(db, "configuracion", "general"), newSettings);
      showToast("Configuración guardada y sincronizada en la nube.", "success");
    } catch (err) {
      console.error("Error al sincronizar ajustes en Firestore:", err);
      showToast("Configuración guardada localmente.", "warning");
    }
  };

  return (
    <div className="min-h-screen pb-24 relative print:pb-0 print:bg-white font-sans">
      {/* Notificaciones Toast Accesibles */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4" aria-live="polite">
        {toasts.map(toast => (
          <div 
            key={toast.id} 
            className={`pointer-events-auto p-4 rounded-2xl shadow-xl flex items-center gap-3 text-xs font-bold border transition-all animate-slide-up ${
              toast.type === "success" 
                ? "bg-emerald-600 text-white border-emerald-500 shadow-emerald-500/20" 
                : toast.type === "warning"
                ? "bg-amber-500 text-white border-amber-400 shadow-amber-500/20"
                : toast.type === "error"
                ? "bg-red-600 text-white border-red-500 shadow-red-500/20"
                : "bg-slate-900 text-white border-slate-800 shadow-slate-900/20"
            }`}
          >
            {toast.type === "success" ? <CheckCircle className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
            <p className="flex-1 leading-snug">{toast.message}</p>
          </div>
        ))}
      </div>

      {/* Cinta Superior Institucional (no fija al hacer scroll para ganar espacio en móvil) */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-slate-200 text-[10px] py-1.5 px-3 sm:px-4 print:hidden">
        <div className="max-w-4xl mx-auto flex justify-between items-center gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className={`w-2 h-2 rounded-full ${isOnline ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-orange-500 animate-pulse"}`}></span>
              <span className="font-bold tracking-wide uppercase hidden xs:inline">
                {isOnline ? <span className="text-emerald-400 font-mono">EN LÍNEA</span> : <span className="text-orange-400 font-mono">OFFLINE</span>}
              </span>
            </div>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <span className="text-amber-300/95 font-extrabold tracking-wide truncate flex items-center gap-1">
              <span>☦</span>
              <span>Paz y Bien • Colegio San Buenaventura</span>
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 font-bold text-[10px] shrink-0">
            <button
              type="button"
              onClick={() => setShowMenuModal(true)}
              className="text-white hover:text-white transition-all flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 px-3 py-1 rounded-full border border-emerald-300/40 shadow-sm shadow-emerald-950/40 active:scale-95 font-black text-[11px]"
              title="Ver Menú del Mes"
            >
              <UtensilsCrossed className="w-3.5 h-3.5 text-emerald-200" />
              <span>Menú del Mes</span>
            </button>
            <a 
              href={appSettings?.incidenciasUrl || "https://comedorcsb-incidencias.vercel.app/"} 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-amber-300 hover:text-amber-200 transition-colors flex items-center gap-1 bg-amber-500/15 px-2 py-0.5 rounded-full border border-amber-400/20"
              title="Abrir Gestión de Incidencias en el Comedor"
            >
              <AlertTriangle className="w-3 h-3 text-amber-400" />
              <span>Incidencias</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-75 hidden sm:inline" />
            </a>
            <button onClick={() => setShowHelp(true)} className="text-blue-200 hover:text-white transition-colors flex items-center gap-1">
              <HelpCircle className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden sm:inline">Ayuda</span>
            </button>
          </div>
        </div>
      </div>

      {/* Cabecera Institucional Colegio San Buenaventura (Mobile-First) */}
      <header className="bg-white/90 dark:bg-slate-950/90 border-b border-slate-200/70 dark:border-slate-800/70 sticky top-0 z-20 shadow-sm backdrop-blur-xl print:hidden">
        
        {/* Barra Principal de Marca y Selector de Vistas Táctil */}
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="relative p-1.5 rounded-2xl bg-gradient-to-br from-white to-blue-50/50 dark:from-slate-900 dark:to-slate-950 shadow-md border border-blue-200/70 dark:border-slate-800 shrink-0">
              <img src="https://i.ibb.co/YvMv3Qx/Logo-sin-fondo.png" alt="Escudo Colegio San Buenaventura" className="w-10 h-10 sm:w-11 sm:h-11 object-contain" />
              <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-slate-950 ${loadingData ? "bg-amber-400 animate-pulse" : "bg-emerald-500"}`} title={loadingData ? "Sincronizando..." : "Sincronizado con cocina"}></span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-black text-sm sm:text-base leading-tight text-slate-900 dark:text-slate-100 truncate">
                  Comedor San Buenaventura
                </h1>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] text-blue-700 dark:text-blue-400 font-extrabold tracking-wide truncate">
                  Hnos. Menores Conventuales
                </span>
                <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">•</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold hidden sm:inline">
                  {loadingData ? "Sincronizando..." : "Sincronizado en vivo"}
                </span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button 
              onClick={() => setDarkMode(!darkMode)} 
              className="p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
              title="Cambiar tema claro / oscuro"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-600" />}
            </button>

            {/* Selector Directo de Vistas en Tablet/PC (en móvil pasa a barra inferior nativa) */}
            <div className="hidden sm:flex border border-slate-200/80 dark:border-slate-800 p-1 rounded-2xl bg-slate-100/80 dark:bg-slate-900/90 shadow-inner">
              <button 
                onClick={() => { setView("teacher"); }} 
                className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${view === "teacher" ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20" : "text-slate-600 dark:text-slate-400 hover:text-slate-900"}`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Profesor</span>
              </button>
              <button 
                onClick={() => { 
                  setSelectedDate(getLocalISODate());
                  setView("admin");
                }} 
                className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${view === "admin" ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-500/20" : "text-slate-600 dark:text-slate-400 hover:text-slate-900"}`}
              >
                <ChefHat className="w-3.5 h-3.5" />
                <span>Cocina</span>
              </button>
              <button 
                onClick={() => { 
                  setSettingsInitialTab("roster");
                  setView("settings"); 
                }} 
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${view === "settings" ? "bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/20" : "text-slate-600 dark:text-slate-400 hover:text-slate-900"}`}
                title="Acceso Admin: Gestión de Alérgicos y Patrones de Comedor"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Modal de Ayuda Institucional */}
      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in print:hidden">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl max-w-md w-full shadow-2xl relative border border-slate-100 dark:border-slate-700 animate-scale-up">
            <button 
              onClick={() => setShowHelp(false)} 
              className="absolute top-3 right-3 p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4"/>
            </button>
            
            <div className="space-y-4 text-left">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-slate-700">
                <img src="https://i.ibb.co/YvMv3Qx/Logo-sin-fondo.png" alt="Logo SB" className="w-9 h-9 object-contain" />
                <div>
                  <h3 className="font-black text-slate-800 dark:text-slate-100 text-base leading-tight">Guía Rápida • Comedor SB</h3>
                  <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">☦ Paz y Bien • Colegio San Buenaventura</span>
                </div>
              </div>
              
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-3 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
                <p>
                  Bienvenido a la aplicación oficial de gestión del <strong>Comedor Escolar San Buenaventura</strong>:
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li><strong>Pasar lista rápido:</strong> Selecciona tu etapa, curso y letra (o cámbiala en 1 toque desde las píldoras superiores), y ajusta comensales fijos y tickets.</li>
                  <li><strong>Alergias y dietas:</strong> Pulsa [COME HOY] o [FALTA] en cada tarjeta de alumno.</li>
                  <li><strong>Catequesis y Robótica:</strong> Los lunes (4º Pri) y martes (3º Pri) se habilita Catequesis; los martes y jueves se indica el turno tardío de Robótica.</li>
                  <li><strong>Enviar a cocina:</strong> Pulsa el botón inferior. El registro se sincroniza en tiempo real.</li>
                  <li>
                    <strong>Menú del Mes:</strong> Consulta los platos en <a href={appSettings?.menuUrl || "https://drive.google.com/file/d/1VJPKG-rAouCZ-VM1wiFigqdDh3iJ3S61/view?usp=drive_link"} target="_blank" rel="noopener noreferrer" className="text-emerald-600 dark:text-emerald-400 font-bold underline inline-flex items-center gap-0.5">Menú del Mes (Drive) <ExternalLink className="w-2.5 h-2.5 inline" /></a>.
                  </li>
                  <li>
                    <strong>Gestión de Incidencias:</strong> Accede al <a href={appSettings?.incidenciasUrl || "https://comedorcsb-incidencias.vercel.app/"} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 font-bold underline inline-flex items-center gap-0.5">Portal de Incidencias <ExternalLink className="w-2.5 h-2.5 inline" /></a>.
                  </li>
                </ul>
              </div>
              
              <button 
                onClick={() => setShowHelp(false)} 
                className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold shadow-md text-xs transition-all"
              >
                Entendido • Paz y Bien
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Visor Rápido del Menú del Mes */}
      {showMenuModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-sm animate-fade-in print:hidden"
          onClick={() => setShowMenuModal(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full h-[86vh] flex flex-col shadow-2xl border border-slate-200/80 dark:border-slate-700 overflow-hidden animate-scale-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <UtensilsCrossed className="w-5 h-5 text-emerald-100 shrink-0" />
                <div className="text-left min-w-0">
                  <h3 className="font-black text-sm sm:text-base leading-tight truncate">Menú Escolar del Mes</h3>
                  <span className="text-[10px] text-emerald-100/90 font-semibold block">Colegio San Buenaventura • Vista rápida</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={appSettings?.menuUrl || "https://drive.google.com/file/d/1VJPKG-rAouCZ-VM1wiFigqdDh3iJ3S61/view?usp=drive_link"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-95 border border-white/25"
                >
                  <span>Abrir en Drive</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setShowMenuModal(false)}
                  className="p-2 hover:bg-white/20 rounded-xl transition-colors text-white"
                  aria-label="Cerrar visor de menú"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 dark:bg-slate-950 relative">
              <iframe
                src={getDrivePreviewUrl(appSettings?.menuUrl || "https://drive.google.com/file/d/1VJPKG-rAouCZ-VM1wiFigqdDh3iJ3S61/view?usp=drive_link")}
                className="w-full h-full border-0"
                title="Visor del Menú Escolar del Mes"
                allow="autoplay"
              />
            </div>
          </div>
        </div>
      )}

      {/* Contenido Principal */}
      <main className="max-w-4xl mx-auto p-3 sm:p-4 pb-24 sm:pb-8 print:p-0 print:max-w-none">
        <ErrorBoundary>
          {view === "teacher" && (
            <TeacherView 
              db={db} 
              user={currentUser} 
              registrosHoy={registros} 
              appSettings={appSettings}
              showToast={showToast}
              isOnline={isOnline}
              onOpenMenu={() => setShowMenuModal(true)}
              pendingClassTarget={pendingClassTarget}
              clearPendingClassTarget={() => setPendingClassTarget(null)}
            />
          )}
          {view === "admin" && (
            <AdminView 
              registros={registros} 
              selectedDate={selectedDate} 
              setSelectedDate={setSelectedDate} 
              loading={loadingData}
              dataError={dataError}
              onRetry={() => {
                setLoadingData(true);
                setDataError(null);
              }}
              appSettings={appSettings}
              showToast={showToast}
              db={db}
              currentUser={currentUser}
              setView={setView}
              setSettingsInitialTab={setSettingsInitialTab}
              onOpenMenu={() => setShowMenuModal(true)}
              onJumpToClass={(target) => {
                setPendingClassTarget(target);
                setView("teacher");
              }}
            />
          )}
          {view === "settings" && (
            <SettingsView 
              settings={appSettings} 
              onSave={saveSettings} 
              onReset={() => saveSettings(DEFAULT_SETTINGS)} 
              db={db}
              showToast={showToast}
              currentUser={currentUser}
              initialTab={settingsInitialTab}
            />
          )}
        </ErrorBoundary>
      </main>

      {/* Pie de Página Institucional */}
      <footer className="max-w-4xl mx-auto px-4 pt-4 pb-24 sm:pb-8 text-center print:hidden">
        <div className="inline-flex flex-col items-center gap-1.5 px-5 py-3 rounded-2xl bg-white/60 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800/60 backdrop-blur-sm shadow-xs">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-300">
            <img src="https://i.ibb.co/YvMv3Qx/Logo-sin-fondo.png" alt="Escudo SB" className="w-5 h-5 object-contain" />
            <span>Colegio San Buenaventura • Hnos. Menores Conventuales</span>
          </div>
          <p className="text-[10.5px] font-semibold text-amber-700 dark:text-amber-400">
            ☦ «Paz y Bien» • Servicio de Comedor Escolar y Nutrición
          </p>
        </div>
      </footer>

      {/* Barra de Navegación Inferior Nativa para Móviles (< 640px) */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800/80 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] pb-safe-bottom print:hidden" aria-label="Navegación principal móvil">
        <div className="grid grid-cols-4 gap-1 px-2 pt-1.5 pb-1">
          <button
            type="button"
            onClick={() => { triggerHaptic(8); setView("teacher"); }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition-all active:scale-95 ${
              view === "teacher"
                ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 font-black"
                : "text-slate-500 dark:text-slate-400 font-bold"
            }`}
          >
            <Users className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Profesor</span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setSelectedDate(getLocalISODate());
              setView("admin");
            }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition-all active:scale-95 ${
              view === "admin"
                ? "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 font-black"
                : "text-slate-500 dark:text-slate-400 font-bold"
            }`}
          >
            <ChefHat className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Cocina</span>
          </button>
          <button
            type="button"
            onClick={() => { triggerHaptic(8); setShowMenuModal(true); }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition-all active:scale-95 ${
              showMenuModal
                ? "text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 font-black"
                : "text-emerald-700 dark:text-emerald-400 font-bold"
            }`}
          >
            <UtensilsCrossed className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Menú</span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setSettingsInitialTab("roster");
              setView("settings");
            }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition-all active:scale-95 ${
              view === "settings"
                ? "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 font-black"
                : "text-slate-500 dark:text-slate-400 font-bold"
            }`}
          >
            <ShieldCheck className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Admin</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

// VISTA PROFESOR: Formulario paso a paso
function TeacherView({ db, user, registrosHoy, appSettings, showToast, isOnline = true, onOpenMenu, pendingClassTarget, clearPendingClassTarget }) {
  // Configuración clase por defecto (Productividad Profesor 1)
  const defaultClass = useMemo(() => {
    const saved = localStorage.getItem("comedor_default_class");
    return saved ? JSON.parse(saved) : null;
  }, []);

  const [step, setStep] = useState(pendingClassTarget ? 3 : (defaultClass ? 3 : 1));
  const [formData, setFormData] = useState(() => {
    const initTarget = pendingClassTarget || defaultClass;
    const initialData = { 
      etapa: initTarget ? initTarget.etapa : "", 
      curso: initTarget ? initTarget.curso : "", 
      letra: initTarget ? initTarget.letra : "", 
      fijos: 0, tickets: 0, 
      ausencias: "",
      profesorNombre: "",
      profesorSeQueda: false
    };
    (appSettings.actividades || []).forEach(act => {
      initialData[act.id] = 0;
    });
    return initialData;
  });

  const [recordarClase, setRecordarClase] = useState(!!defaultClass);
  const [pendingAnomalyConfirm, setPendingAnomalyConfirm] = useState(null);

  // Salto directo desde "Aulas Pendientes" en Cocina
  useEffect(() => {
    if (pendingClassTarget && pendingClassTarget.etapa && pendingClassTarget.curso && pendingClassTarget.letra) {
      setCompleted(false);
      setIsEditing(false);
      setPendingAnomalyConfirm(null);
      setFormData(prev => ({
        ...prev,
        etapa: pendingClassTarget.etapa,
        curso: pendingClassTarget.curso,
        letra: pendingClassTarget.letra,
        fijos: 0,
        tickets: 0
      }));
      setStep(3);
      if (clearPendingClassTarget) clearPendingClassTarget();
    }
  }, [pendingClassTarget]);

  // Roster de Alumnos de esta clase (Mejora 1)
  const [rosterAlumnos, setRosterAlumnos] = useState([]);
  const [attendance, setAttendance] = useState({}); // { [studentId]: { nombre, nota, dietaBlanda, asiste: true } }
  const [expandedStudentOptions, setExpandedStudentOptions] = useState({});
  const toggleExpandOptions = (id) => setExpandedStudentOptions(prev => ({ ...prev, [id]: !prev[id] }));
  
  const [manualEspeciales, setManualEspeciales] = useState([]); // Dietas introducidas de forma puntual hoy
  const [nuevoEspecial, setNuevoEspecial] = useState({ nombre: "", dietaBlanda: false, nota: "", alergias: [] });
  const [showSpecialForm, setShowSpecialForm] = useState(false);
  const [manualAusencias, setManualAusencias] = useState("");
  const [sending, setSending] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [activeEasterEgg, setActiveEasterEgg] = useState(null);
  const [esExcursion, setEsExcursion] = useState(false);
  const [fechaExcursion, setFechaExcursion] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const yyyy = tomorrow.getFullYear();
    const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const dd = String(tomorrow.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });

  // Historial del aula local (Productividad Profesor 4)
  const [showHistory, setShowHistory] = useState(false);
  const [classHistory, setClassHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Almacenar localmente el nombre del profesor por defecto
  const [savedTeacherName, setSavedTeacherName] = useState(() => {
    return localStorage.getItem("comedor_default_teacher") || "";
  });

  // Clave del LocalStorage para la última sumisión de esta clase (Productividad Profesor 2)
  const lastSubKey = useMemo(() => {
    if (!formData.etapa || !formData.curso || !formData.letra) return null;
    return `last_sub_${formData.etapa}_${formData.curso}_${formData.letra}`;
  }, [formData.etapa, formData.curso, formData.letra]);

  const lastSubData = useMemo(() => {
    if (!lastSubKey) return null;
    try {
      const raw = localStorage.getItem(lastSubKey);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }, [lastSubKey]);

  const hasLastSub = !!lastSubData;

  // Reiniciar estado de asistencia al cambiar de clase y auto-asignar robótica si aplica
  useEffect(() => {
    setAttendance({});
    setManualEspeciales([]);

    if (formData.etapa === "Primaria" && formData.curso && formData.letra) {
      const dayOfWeek = new Date().getDay();
      const key = `${formData.curso}_${formData.letra}`;
      const scheduledRob = (dayOfWeek === 2 || dayOfWeek === 4) && ROBOTICA_CONFIG.mapa[key] ? ROBOTICA_CONFIG.mapa[key] : 0;
      setFormData(prev => ({
        ...prev,
        robotica: prev.robotica !== undefined && prev.robotica > 0 ? prev.robotica : scheduledRob
      }));
    }
  }, [formData.etapa, formData.curso, formData.letra]);

  // Cargar estudiantes del Roster permanente para la clase elegida (Mejora 1)
  useEffect(() => {
    if (step !== 3 || !formData.etapa || !formData.curso || !formData.letra) return;
    
    const q = query(
      collection(db, "alumnos_especiales"),
      where("etapa", "==", formData.etapa),
      where("curso", "==", formData.curso),
      where("letra", "==", formData.letra)
    );
    
    const unsubscribe = onSnapshot(q, (snap) => {
      const students = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setRosterAlumnos(students);
      
      // Inicializar el mapa de asistencia respetando tipoHabitual (fijo vs no_comedor)
      setAttendance(prev => {
        const newAttendance = { ...prev };
        students.forEach(s => {
          if (newAttendance[s.id] === undefined || !newAttendance[s.id].userModified) {
            let defaultOption = "falta";
            if (s.tipoHabitual === "fijo") {
              defaultOption = esExcursion ? "picnic" : "comedor";
            }
            newAttendance[s.id] = {
              nombre: s.nombre,
              nota: s.nota,
              dietaBlanda: s.dietaBlanda,
              option: defaultOption,
              userModified: false
            };
          }
        });
        return newAttendance;
      });
    }, (err) => {
      console.error("Error al cargar Roster en TeacherView:", err);
    });
    
    return () => unsubscribe();
  }, [step, formData.etapa, formData.curso, formData.letra, db, esExcursion]);

  // Cargar historial de esta clase sin requerir índices compuestos de Firebase (Productividad Profesor 4)
  useEffect(() => {
    if (!showHistory || step !== 3 || !formData.etapa || !formData.curso || !formData.letra) return;
    
    setHistoryLoading(true);
    const q = query(
      collection(db, "registros_diarios"),
      where("etapa", "==", formData.etapa),
      where("curso", "==", formData.curso),
      where("letra", "==", formData.letra)
    );
    
    getDocs(q).then((snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      // Ordenamos cronológicamente en el cliente y extraemos los últimos 10
      const sorted = data.sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 10);
      setClassHistory(sorted);
      setHistoryLoading(false);
    }).catch(err => {
      console.error("Error al cargar historial del aula:", err);
      setHistoryLoading(false);
      showToast("Error al cargar el historial del aula.", "error");
    });
  }, [showHistory, step, formData.etapa, formData.curso, formData.letra, db]);

  // Al cargar el paso 3 o al marcar profesorSeQueda, autocompletamos con el guardado
  useEffect(() => {
    if (formData.profesorSeQueda && !formData.profesorNombre) {
      setFormData(prev => ({ ...prev, profesorNombre: savedTeacherName }));
    }
  }, [formData.profesorSeQueda, savedTeacherName]);

  // Manejar cambio de checkbox de recordar clase
  useEffect(() => {
    if (step === 3 && formData.etapa && formData.curso && formData.letra) {
      if (recordarClase) {
        localStorage.setItem("comedor_default_class", JSON.stringify({
          etapa: formData.etapa,
          curso: formData.curso,
          letra: formData.letra
        }));
      } else {
        localStorage.removeItem("comedor_default_class");
      }
    }
  }, [recordarClase, step, formData.etapa, formData.curso, formData.letra]);

  // Cursos disponibles según la etapa seleccionada
  const cursosDisponibles = useMemo(() => {
    if (formData.etapa === "Infantil") return appSettings.cursosInfantil;
    if (formData.etapa === "Primaria") return appSettings.cursosPrimaria;
    return [];
  }, [formData.etapa, appSettings]);

  // Opciones de actividades extra dinámicas según reglas de Ajustes
  const activeActivitiesForClass = useMemo(() => {
    const dayOfWeek = new Date().getDay(); // 1 = Lunes, 2 = Martes, etc.
    if (!formData.etapa || !formData.curso) return [];
    
    const key = `${formData.curso}_${formData.letra}`;
    const isRobClass = (dayOfWeek === 2 || dayOfWeek === 4) && ROBOTICA_CONFIG.mapa[key];

    return (appSettings.actividades || []).filter(act => {
      if (act.etapa !== formData.etapa) return false;
      if (act.id === "robotica") {
        return !!isRobClass;
      }
      if (act.id === "catequesis") {
        // Lunes en 4º de Primaria o Martes en 3º de Primaria
        return formData.etapa === "Primaria" && (
          (formData.curso === "3º" && dayOfWeek === 2) ||
          (formData.curso === "4º" && dayOfWeek === 1)
        );
      }
      if (!act.cursos || !Array.isArray(act.cursos) || !act.cursos.includes(formData.curso)) return false;
      
      const days = act.schedule?.[formData.curso] || [];
      return Array.isArray(days) && days.includes(dayOfWeek);
    });
  }, [formData.etapa, formData.curso, formData.letra, appSettings.actividades]);

  const resetForm = () => {
    const defaultFormData = { 
      etapa: "", curso: "", letra: "", 
      fijos: 0, tickets: 0, 
      ausencias: "", 
      profesorNombre: "", 
      profesorSeQueda: false 
    };
    (appSettings.actividades || []).forEach(act => {
      defaultFormData[act.id] = 0;
    });
    setFormData(defaultFormData);
    setManualEspeciales([]);
    setRosterAlumnos([]);
    setAttendance({});
    setNuevoEspecial({ nombre: "", dietaBlanda: false, nota: "", alergias: [] });
    setShowSpecialForm(false);
    setManualAusencias("");
    setIsEditing(false);
    setEsExcursion(false);
    setFechaExcursion(() => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const yyyy = tomorrow.getFullYear();
      const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
      const dd = String(tomorrow.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    });
    setStep(1);
    setCompleted(false);
    setShowHistory(false);
  };

  const handleClearDefaultClass = () => {
    localStorage.removeItem("comedor_default_class");
    setRecordarClase(false);
    resetForm();
  };

  // Manejador numérico mejorado (sin NaN y límites configurables)
  const handleInputChange = (field, value) => {
    if (value === "") {
      setFormData(prev => ({ ...prev, [field]: "" })); // Permitir que esté vacío temporalmente mientras escribe
      return;
    }
    let num = parseInt(value);
    if (isNaN(num)) num = 0;
    if (num < 0) num = 0;
    if (num > appSettings.maxComensales) num = appSettings.maxComensales;
    setFormData(prev => ({ ...prev, [field]: num }));
  };

  // Incrementar/decrementar manejador seguro con feedback háptico
  const adjustValue = (field, delta) => {
    const currentValue = Number(formData[field]) || 0;
    let newValue = currentValue + delta;
    if (newValue < 0) newValue = 0;
    if (newValue > appSettings.maxComensales) newValue = appSettings.maxComensales;
    triggerHaptic(10);
    setPendingAnomalyConfirm(null);
    setFormData(prev => ({ ...prev, [field]: newValue }));
  };

  // Alumnos de Roster Ausente compilados para visualización (Mejora 1)
  const rosterAbsentes = useMemo(() => {
    return rosterAlumnos
      .filter(s => s.tipoHabitual === "fijo" && attendance[s.id] && attendance[s.id].option === "falta")
      .map(s => `${s.nombre} (${s.nota || "Dieta Especial"})`);
  }, [rosterAlumnos, attendance]);

  // Alumnos Dieta Especial temporales/ocasionales
  const addManualEspecial = () => {
    if (!nuevoEspecial.nombre.trim()) {
      showToast("Debes escribir el nombre del alumno.", "warning");
      return;
    }
    const alergiasList = [...nuevoEspecial.alergias];
    if (nuevoEspecial.nota.trim()) {
      alergiasList.push(nuevoEspecial.nota.trim());
    }

    setManualEspeciales([...manualEspeciales, { 
      id: Date.now(),
      nombre: nuevoEspecial.nombre.trim(), 
      dietaBlanda: nuevoEspecial.dietaBlanda, 
      nota: alergiasList.join(", "),
      esTemporal: true
    }]);
    
    setNuevoEspecial({ nombre: "", dietaBlanda: false, nota: "", alergias: [] });
    setShowSpecialForm(false);
    showToast("Alumno añadido a dietas de hoy.", "success");
  };

  const removeManualEspecial = (id) => {
    setManualEspeciales(manualEspeciales.filter(e => e.id !== id));
    showToast("Alumno eliminado de la lista.", "info");
  };

  const toggleAlergiaTag = (tag) => {
    setNuevoEspecial(prev => {
      const act = prev.alergias.includes(tag) 
        ? prev.alergias.filter(a => a !== tag) 
        : [...prev.alergias, tag];
      return { ...prev, alergias: act };
    });
  };

  const updateStudentAttendanceOption = (studentId, option) => {
    setAttendance(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        option: option,
        userModified: true
      }
    }));
  };

  // Alternar opciones de picnics/comedor de forma automática al cambiar esExcursion
  useEffect(() => {
    setAttendance(prev => {
      const syncAtt = { ...prev };
      Object.keys(syncAtt).forEach(id => {
        const s = rosterAlumnos.find(x => x.id === id);
        if (s && s.tipoHabitual === "fijo") {
          if (esExcursion && syncAtt[id].option === "comedor") {
            syncAtt[id].option = "picnic";
          } else if (!esExcursion && syncAtt[id].option === "picnic") {
            syncAtt[id].option = "comedor";
          }
        }
      });
      return syncAtt;
    });
  }, [esExcursion, rosterAlumnos]);

  // Cargar datos del día anterior desde el almacenamiento local (Productividad Profesor 2)
  const handleLoadLastSubmission = () => {
    if (!lastSubKey) return;
    const dataStr = localStorage.getItem(lastSubKey);
    if (!dataStr) {
      showToast("No se encontraron registros anteriores locales para esta clase.", "warning");
      return;
    }
    try {
      const data = JSON.parse(dataStr);
      setFormData(prev => ({
        ...prev,
        fijos: data.fijos || 0,
        tickets: data.tickets || 0,
        profesorSeQueda: !!data.profesorSeQueda,
        profesorNombre: data.profesorNombre || ""
      }));
      setManualEspeciales(data.manualEspeciales || []);
      setManualAusencias(data.manualAusencias || "");
      
      const savedOptions = data.especialesOptions || {};
      const savedIds = data.especialesRosterIds || [];
      setAttendance(prev => {
        const syncAtt = { ...prev };
        (rosterAlumnos || []).forEach(s => {
          if (savedOptions[s.id]) {
            syncAtt[s.id] = {
              nombre: s.nombre,
              nota: s.nota,
              dietaBlanda: s.dietaBlanda,
              option: savedOptions[s.id],
              userModified: true
            };
          } else if (savedIds.includes(s.id) && s.tipoHabitual === "fijo") {
            syncAtt[s.id] = {
              nombre: s.nombre,
              nota: s.nota,
              dietaBlanda: s.dietaBlanda,
              option: esExcursion ? "picnic" : "comedor",
              userModified: true
            };
          } else {
            syncAtt[s.id] = {
              nombre: s.nombre,
              nota: s.nota,
              dietaBlanda: s.dietaBlanda,
              option: s.tipoHabitual === "fijo" ? (esExcursion ? "picnic" : "comedor") : "falta",
              userModified: false
            };
          }
        });
        return syncAtt;
      });

      showToast("Asistencia de ayer cargada con éxito.", "success");
    } catch (e) {
      console.error(e);
      showToast("Error al decodificar la asistencia de ayer.", "error");
    }
  };

  const enableEditMode = () => {
    if (!yaRegistrado) return;
    setIsEditing(true);
    setEsExcursion(!!yaRegistrado.esExcursion);
    setFechaExcursion(yaRegistrado.fecha || getLocalISODate());
    setFormData(prev => {
      const data = {
        ...prev,
        fijos: yaRegistrado.fijos || 0,
        tickets: yaRegistrado.tickets || 0,
        profesorSeQueda: !!yaRegistrado.profesorNombre,
        profesorNombre: yaRegistrado.profesorNombre || ""
      };
      (appSettings.actividades || []).forEach(act => {
        data[act.id] = yaRegistrado[act.id] || 0;
      });
      return data;
    });

    const manualEsps = [];
    (yaRegistrado.especiales || []).forEach(e => {
      if (!e.rosterId) {
        manualEsps.push({
          id: Date.now() + Math.random(),
          nombre: e.nombre,
          dietaBlanda: e.dietaBlanda,
          nota: e.nota,
          option: e.option || (yaRegistrado.esExcursion ? "picnic" : "comedor"),
          esTemporal: true
        });
      }
    });

    setManualEspeciales(manualEsps);
    setAttendance(prev => {
      const syncAtt = { ...prev };
      (rosterAlumnos || []).forEach(s => {
        const found = (yaRegistrado.especiales || []).find(e => e.rosterId === s.id);
        syncAtt[s.id] = {
          nombre: s.nombre,
          nota: s.nota,
          dietaBlanda: s.dietaBlanda,
          option: found ? (found.option || (yaRegistrado.esExcursion ? "picnic" : "comedor")) : "falta",
          userModified: true
        };
      });
      return syncAtt;
    });

    let manualObs = yaRegistrado.observaciones || "";
    if (!manualObs && yaRegistrado.ausencias && !yaRegistrado.ausencias.startsWith("Faltan alumnos estables:")) {
      manualObs = yaRegistrado.ausencias;
    }
    setManualAusencias(manualObs);
  };

  // Habilitar la edición de registros (sin contraseña para el profesor)
  const handleEditClickProtected = () => {
    enableEditMode();
  };

  const currentTotal = (Number(formData.fijos) || 0) + (Number(formData.tickets) || 0);

  const especialesCount = useMemo(() => {
    const rosterCount = (rosterAlumnos || []).filter(s => {
      const att = attendance[s.id];
      if (!att) return s.tipoHabitual === "fijo";
      return att.option !== "falta" && att.asiste !== false;
    }).length;
    return rosterCount + (manualEspeciales || []).length;
  }, [rosterAlumnos, attendance, manualEspeciales]);

  const [yaRegistrado, setYaRegistrado] = useState(null);

  // Escuchar en tiempo real si esta clase y fecha concreta ya están registradas
  useEffect(() => {
    if (!formData.etapa || !formData.curso || !formData.letra) {
      setYaRegistrado(null);
      return;
    }
    const targetDate = esExcursion && fechaExcursion ? fechaExcursion : getLocalISODate();
    const docId = `${targetDate}_${formData.etapa}_${formData.curso}_${formData.letra}`;
    
    const docRef = doc(db, "registros_diarios", docId);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        setYaRegistrado({ id: docSnap.id, ...docSnap.data() });
      } else {
        setYaRegistrado(null);
      }
    }, (err) => {
      console.error("Error al escuchar registro de aula:", err);
    });
    
    return () => unsubscribe();
  }, [formData.etapa, formData.curso, formData.letra, esExcursion, fechaExcursion, db]);

  const handleSubmit = async () => {
    if (yaRegistrado && !isEditing) return;
    
    // Comprobar campos sin añadir
    if (showSpecialForm && nuevoEspecial.nombre.trim().length > 0) {
      showToast("⚠️ Tienes un alumno escrito pero no añadido. Pulsa 'Añadir alumno' antes de enviar.", "warning");
      return;
    }
    
    if (formData.profesorSeQueda && !formData.profesorNombre.trim()) {
      showToast("⚠️ Has marcado que el profesor/a se queda, pero falta introducir su nombre.", "warning");
      return;
    }

    // Validación inteligente anti-errores por cambio brusco (>50% y >=5 platos respecto al último parte)
    if (!pendingAnomalyConfirm && lastSubData && !esExcursion) {
      const lastTotal = (Number(lastSubData.fijos) || 0) + (Number(lastSubData.tickets) || 0);
      if (lastTotal >= 6 && Math.abs(currentTotal - lastTotal) >= 5 && Math.abs(currentTotal - lastTotal) / lastTotal >= 0.5) {
        setPendingAnomalyConfirm({ lastTotal, currentTotal });
        triggerHaptic([15, 30, 15]);
        showToast(`⚠️ Cambio grande detectado (antes ${lastTotal}, hoy ${currentTotal}). Pulsa de nuevo para confirmar.`, "warning");
        return;
      }
    }
    setPendingAnomalyConfirm(null);

    setSending(true);
    const targetDate = esExcursion && fechaExcursion ? fechaExcursion : getLocalISODate();
    const docId = `${targetDate}_${formData.etapa}_${formData.curso}_${formData.letra}`;
    
    // Guardar nombre del profesor para autocompletados futuros
    if (formData.profesorSeQueda && formData.profesorNombre.trim()) {
      localStorage.setItem("comedor_default_teacher", formData.profesorNombre.trim());
      setSavedTeacherName(formData.profesorNombre.trim());
    }

    // 1. Compilar listado final de alumnos especiales que COMERÁN HOY (Mejora 1)
    const rosterPresentes = rosterAlumnos
      .filter(s => attendance[s.id] && attendance[s.id].option !== "falta")
      .map(s => ({
        nombre: s.nombre,
        dietaBlanda: s.dietaBlanda,
        nota: s.nota,
        rosterId: s.id, // Guardamos referencia al ID del Roster permanente
        option: attendance[s.id].option || (esExcursion ? "picnic" : "comedor")
      }));
    
    const manualEspecialesConOption = manualEspeciales.map(e => ({
      ...e,
      option: e.option || (esExcursion ? "picnic" : "comedor")
    }));

    const especialesFinal = [...rosterPresentes, ...manualEspecialesConOption];

    // 2. Compilar texto de ausencias exclusivas del Roster
    const ausenciasTexto = rosterAbsentes.join(", ");
    const observacionesTexto = (manualAusencias || "").trim();
    
    try {
      // Registrar datos del aula en Firestore (sin valores undefined)
      const documentData = {
        fecha: targetDate, 
        timestamp: Date.now(), 
        etapa: formData.etapa || "Primaria", 
        curso: formData.curso || "1º", 
        letra: formData.letra || "A", 
        fijos: Number(formData.fijos) || 0, 
        tickets: Number(formData.tickets) || 0, 
        total: currentTotal,
        totalPlatos: currentTotal,
        // Modelo canónico estructurado:
        serviceType: esExcursion ? "picnic" : "dining",
        absentSpecialStudents: rosterAbsentes,
        generalObservation: observacionesTexto,
        teacherName: formData.profesorSeQueda ? (formData.profesorNombre || "").trim() : null,
        teacherEats: Boolean(formData.profesorSeQueda),
        // Campos de compatibilidad operativa:
        ausencias: ausenciasTexto,
        observaciones: observacionesTexto,
        profesorNombre: formData.profesorSeQueda ? (formData.profesorNombre || "").trim() : "",
        profesorSeQueda: Boolean(formData.profesorSeQueda),
        especiales: especialesFinal, 
        especialesPresentes: rosterPresentes,
        especialesAusentes: rosterAbsentes.map(nombre => ({ nombre, nota: "Ausente", option: "falta" })),
        autorUid: (user && user.uid) ? user.uid : "profesor_aula",
        autorNombre: (user && (user.displayName || user.email)) ? (user.displayName || user.email) : "Docente",
        modalidad: esExcursion ? "picnic" : "comedor",
        fechaExcursion: (esExcursion && fechaExcursion) ? fechaExcursion : "",
        estado: isEditing ? "corregido" : "enviado",
        registradoPor: (user && user.uid) ? user.uid : "profesor_aula",
        esExcursion: Boolean(esExcursion)
      };
      
      (appSettings.actividades || []).forEach(act => {
        documentData[act.id] = Number(formData[act.id]) || 0;
      });

      let queuedOffline = !isOnline;
      if (isOnline) {
        await Promise.race([
          setDoc(doc(db, "registros_diarios", docId), documentData),
          new Promise((resolve) => setTimeout(() => { queuedOffline = true; resolve(); }, 4000))
        ]);
      } else {
        setDoc(doc(db, "registros_diarios", docId), documentData).catch(err => {
          console.warn("Offline queued write error:", err);
        });
      }
      
      // Registrar evento en auditoría de forma segura
      try {
        await logAuditEvent({
          userId: (user && user.uid) ? user.uid : "profesor_aula",
          userName: (user && (user.displayName || user.email)) ? (user.displayName || user.email) : "Docente",
          userRole: (user && user.rol) ? user.rol : "teacher",
          action: isEditing ? "UPDATE_RECORD" : "CREATE_RECORD",
          targetType: "registro",
          targetId: docId,
          details: {
            fecha: targetDate,
            etapa: formData.etapa,
            curso: formData.curso,
            letra: formData.letra,
            total: currentTotal,
            modalidad: esExcursion ? "picnic" : "comedor"
          }
        });
      } catch (auditErr) {
        console.warn("Audit non-critical error:", auditErr);
      }
      
      // 3. Guardar copia local de este envío para el botón "Cargar datos de ayer" (Productividad Profesor 2)
      if (lastSubKey) {
        localStorage.setItem(lastSubKey, JSON.stringify({
          fijos: Number(formData.fijos) || 0,
          tickets: Number(formData.tickets) || 0,
          profesorSeQueda: formData.profesorSeQueda,
          profesorNombre: formData.profesorNombre,
          especialesRosterIds: rosterPresentes.map(s => s.rosterId),
          especialesOptions: rosterPresentes.reduce((acc, s) => {
            acc[s.rosterId] = s.option;
            return acc;
          }, {}),
          manualEspeciales: manualEspeciales,
          manualAusencias: manualAusencias
        }));
      }

      // 4. Recalcular los totales diarios agregados (Mejora 3) en segundo plano para evitar bloqueos
      updateDailyTotals(db, targetDate).catch(err => {
        console.error("Error al actualizar totales diarios en segundo plano:", err);
      });
      
      setSending(false); 
      setCompleted(true);
      triggerHaptic([15, 40, 15]);
      
      // Lanzar confeti y comprobar Easter Egg al completar envío con éxito
      const easterEggInfo = checkEasterEgg(formData.fijos, formData.tickets, formData.profesorSeQueda);

      if (easterEggInfo) {
        setActiveEasterEgg(easterEggInfo);
        if (window.confetti) {
          const duration = 2.5 * 1000;
          const end = Date.now() + duration;
          (function frame() {
            window.confetti({
              particleCount: 5,
              angle: 60,
              spread: 55,
              origin: { x: 0 },
              colors: ['#fbbf24', '#f59e0b', '#d97706']
            });
            window.confetti({
              particleCount: 5,
              angle: 120,
              spread: 55,
              origin: { x: 1 },
              colors: ['#fbbf24', '#f59e0b', '#d97706']
            });
            if (Date.now() < end) {
              requestAnimationFrame(frame);
            }
          }());
        }
      } else if (window.confetti) {
        window.confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.75 }
        });
      }
      showToast(
        queuedOffline
          ? "Sin conexión: parte guardado en cola local. Se sincronizará automáticamente."
          : "¡Asistencia enviada a cocina con éxito!",
        queuedOffline ? "warning" : "success"
      );
    } catch (error) { 
      console.error(error);
      showToast("Error de conexión. Se guardará localmente.", "error"); 
      setSending(false); 
    }
  };

  const todayDateFormatted = useMemo(() => {
    try {
      const str = new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
      return str.charAt(0).toUpperCase() + str.slice(1);
    } catch (e) {
      return getLocalISODate();
    }
  }, []);

  const institutionalGreeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 14) return "¡Buenos días! Paz y Bien";
    if (h < 20) return "¡Buenas tardes! Paz y Bien";
    return "¡Buenas noches! Paz y Bien";
  }, []);

  const todaySpecialBanner = useMemo(() => {
    const dow = new Date().getDay();
    const daysEs = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    const activeToday = [];
    (appSettings?.actividades || []).forEach(act => {
      const cursosHoy = Object.entries(act.schedule || {})
        .filter(([, days]) => Array.isArray(days) && days.includes(dow))
        .map(([curso]) => curso);
      if (cursosHoy.length > 0) {
        const icon = act.icon === "Bot" ? "🤖" : "📖";
        activeToday.push({ icon, label: `${act.nombre} (${cursosHoy.join(", ")})` });
      }
    });
    if (activeToday.length > 0) {
      return {
        icon: activeToday.map(a => a.icon).join(""),
        text: `Hoy ${daysEs[dow]}: ${activeToday.map(a => a.label).join(" y ")}`,
        tone: "amber"
      };
    }
    return { icon: "🍽️", text: "Servicio diario de Comedor Escolar San Buenaventura", tone: "blue" };
  }, [appSettings?.actividades]);

  const findGroupRecord = (etp, crs, ltr) => {
    return (registrosHoy || []).find(r => r.etapa === etp && r.curso === crs && r.letra === ltr);
  };

  const countStageRegistered = (etp) => {
    return (registrosHoy || []).filter(r => r.etapa === etp).length;
  };

  if (completed) return (
    <div className="flex flex-col items-center justify-center py-8 sm:py-14 text-center animate-scale-up px-2">
      <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 max-w-md w-full flex flex-col items-center relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-blue-600 via-emerald-500 to-amber-500"></div>
        
        <div className="w-20 h-20 bg-gradient-to-br from-emerald-100 to-teal-50 dark:from-emerald-950/60 dark:to-teal-900/30 rounded-3xl flex items-center justify-center mb-4 text-emerald-600 dark:text-emerald-400 shadow-inner border border-emerald-200/60 dark:border-emerald-800/50">
          <ClipboardCheck className="w-10 h-10" />
        </div>

        <span className="text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 px-3 py-1 rounded-full border border-amber-200/60 dark:border-amber-800/50 mb-2">
          ☦ Paz y Bien • Registro Confirmado
        </span>

        <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100 mb-1">¡Datos Enviados a Cocina!</h2>
        <p className="text-slate-500 dark:text-slate-400 mb-4 text-xs sm:text-sm">
          El aula <span className="font-black text-blue-600 dark:text-blue-400">{formData.curso} {formData.letra} ({formData.etapa})</span> ya está sincronizada con <strong className="text-slate-800 dark:text-slate-200">{currentTotal} platos</strong>.
        </p>

        {/* Acceso rápido para pasar lista a otra letra del mismo curso en 1 toque */}
        {formData.etapa && formData.curso && (
          <div className="w-full bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-800 mb-4">
            <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-400 mb-2">
              ¿Pasar lista a otro grupo de {formData.curso} {formData.etapa}?
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(appSettings.letras || ["A", "B", "C"]).map(ltr => {
                const isDone = !!findGroupRecord(formData.etapa, formData.curso, ltr);
                return (
                  <button
                    key={ltr}
                    type="button"
                    onClick={() => {
                      setCompleted(false);
                      setIsEditing(false);
                      setFormData(prev => ({ ...prev, letra: ltr }));
                      setStep(3);
                    }}
                    className={`py-2 px-3 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 border transition-all active:scale-95 ${
                      isDone
                        ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 hover:border-blue-400 shadow-xs"
                    }`}
                  >
                    <span>{formData.curso} {ltr}</span>
                    {isDone && <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="w-full bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-900/40 rounded-2xl p-3 mb-5 text-[11px] text-amber-900 dark:text-amber-200 italic font-medium">
          «Comienza haciendo lo que es necesario, después lo que es posible...» — Gracias por cuidar de nuestros alumnos en San Buenaventura.
        </div>

        <button 
          onClick={resetForm} 
          className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black py-3.5 rounded-2xl shadow-lg shadow-blue-500/25 active:scale-95 transition-all text-xs uppercase tracking-wider"
        >
          Registrar otro curso o etapa
        </button>
      </div>
    </div>
  );

  return (
    <div className="glass-panel rounded-3xl overflow-hidden shadow-xl animate-scale-up">
      {/* Banner Institucional de Bienvenida y Contexto Diario */}
      <div className="sb-hero-gradient px-4 sm:px-6 py-4 text-white relative overflow-hidden">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 text-left">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-widest bg-amber-400/25 text-amber-200 border border-amber-300/30 px-2.5 py-0.5 rounded-full">
                ☦ {institutionalGreeting}
              </span>
              <span className="text-[11px] font-bold text-blue-100/90 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-emerald-300" />
                <span>{todayDateFormatted}</span>
              </span>
            </div>
            <div className="text-xs sm:text-sm font-extrabold text-white/95 flex items-center gap-1.5 pt-0.5">
              <span>{todaySpecialBanner.icon}</span>
              <span>{todaySpecialBanner.text}</span>
            </div>
          </div>

          <button 
            type="button"
            onClick={() => {
              if (onOpenMenu) {
                onOpenMenu();
              } else {
                window.open(appSettings?.menuUrl || "https://drive.google.com/file/d/1VJPKG-rAouCZ-VM1wiFigqdDh3iJ3S61/view?usp=drive_link", "_blank", "noopener,noreferrer");
              }
            }}
            className="self-stretch sm:self-center px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-emerald-950/40 border border-emerald-300/40 flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 hover:ring-2 hover:ring-emerald-300/50 cursor-pointer"
            title="Ver el menú del mes"
          >
            <UtensilsCrossed className="w-4 h-4 text-emerald-100" />
            <span className="tracking-wide">🍽️ Ver Menú del Mes</span>
            <Eye className="w-3.5 h-3.5 text-emerald-100/90" />
          </button>
        </div>
        <School className="absolute -right-4 -bottom-5 w-24 h-24 text-white/5 rotate-12 pointer-events-none" />
      </div>

      {/* Barra de Progreso Visual Interactiva */}
      <div className="flex items-center justify-between px-5 sm:px-8 py-3.5 border-b border-slate-200/60 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-900/40">
        {[1, 2, 3].map((s) => (
          <React.Fragment key={s}>
            <button
              type="button"
              disabled={s > step}
              onClick={() => { if (s < step) setStep(s); }}
              className={`flex items-center gap-2 group ${s < step ? "cursor-pointer" : "cursor-default"}`}
            >
              <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-black text-xs transition-all duration-300 ${
                step === s 
                  ? "bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-4 ring-blue-500/15 scale-105" 
                  : step > s 
                    ? "bg-emerald-500 text-white shadow-xs group-hover:bg-emerald-600" 
                    : "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600"
              }`}>
                {step > s ? <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5" /> : s}
              </div>
              <span className={`text-[10.5px] font-extrabold tracking-wider uppercase ${
                step === s ? "text-blue-600 dark:text-blue-400" : step > s ? "text-emerald-600 dark:text-emerald-400 hidden sm:inline" : "text-slate-400 dark:text-slate-500 hidden sm:inline"
              }`}>
                {s === 1 ? "Etapa" : s === 2 ? "Curso" : "Asistencia"}
              </span>
            </button>
            {s < 3 && (
              <div className={`flex-1 h-1 mx-2.5 sm:mx-4 rounded-full transition-all duration-500 ${
                step > s ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-800"
              }`} />
            )}
          </React.Fragment>
        ))}
      </div>
      
      <div className="p-4 sm:p-6">
        {/* Cabecera de navegación del paso */}
        {step === 2 && (
          <div className="flex justify-between items-center mb-4">
            <button 
              type="button"
              onClick={() => setStep(1)} 
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-300 font-extrabold text-xs transition-all active:scale-95"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Cambiar Etapa ({formData.etapa})</span>
            </button>
            <span className="text-[11px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-wider bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1 rounded-lg border border-blue-200/50 dark:border-blue-900">
              {formData.etapa} {formData.curso && `• ${formData.curso}`}
            </span>
          </div>
        )}

        {/* PASO 1: Selección Etapa con Progreso en Vivo */}
        {step === 1 && (
          <div className="space-y-4 animate-slide-right py-1">
            <div className="text-center space-y-1 mb-4">
              <h2 className="text-lg sm:text-xl font-black text-slate-800 dark:text-slate-100">¿Qué etapa vas a registrar hoy?</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Selecciona tu etapa educativa para elegir aula</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
              {(() => {
                const infDone = countStageRegistered("Infantil");
                const infTotal = (appSettings.cursosInfantil?.length || 3) * (appSettings.letras?.length || 3);
                const priDone = countStageRegistered("Primaria");
                const priTotal = (appSettings.cursosPrimaria?.length || 6) * (appSettings.letras?.length || 3);
                return (
                  <>
                    <button 
                      onClick={() => { setFormData(prev => ({ ...prev, etapa: "Infantil", curso: "", letra: "" })); setStep(2); }} 
                      className="interactive-card flex flex-col justify-between p-5 sm:p-6 bg-gradient-to-br from-pink-50/70 via-white to-rose-50/40 dark:from-pink-950/20 dark:via-slate-900 dark:to-slate-900 border-2 border-pink-200/80 dark:border-pink-900/50 rounded-3xl hover:border-pink-500 dark:hover:border-pink-500 transition-all group text-left shadow-sm"
                    >
                      <div className="flex items-center gap-4 w-full">
                        <div className="p-4 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 text-white group-hover:scale-110 transition-transform shadow-md shadow-pink-500/20">
                          <Baby className="w-8 h-8" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100 group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors">
                              Educación Infantil
                            </span>
                            <ChevronRight className="w-5 h-5 text-pink-400 group-hover:translate-x-1 transition-transform" />
                          </div>
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mt-0.5">
                            1º, 2º y 3º de Infantil (3 a 5 años)
                          </span>
                        </div>
                      </div>
                      <div className="mt-4 pt-3 border-t border-pink-100 dark:border-slate-800 w-full flex items-center justify-between text-[11px] font-bold">
                        <span className="text-pink-700 dark:text-pink-300">Progreso de hoy:</span>
                        <span className="bg-pink-100 dark:bg-pink-950/60 text-pink-800 dark:text-pink-200 px-2.5 py-0.5 rounded-full font-black">
                          {infDone} / {infTotal} aulas listas
                        </span>
                      </div>
                    </button>
                    
                    <button 
                      onClick={() => { setFormData(prev => ({ ...prev, etapa: "Primaria", curso: "", letra: "" })); setStep(2); }} 
                      className="interactive-card flex flex-col justify-between p-5 sm:p-6 bg-gradient-to-br from-blue-50/70 via-white to-indigo-50/40 dark:from-blue-950/20 dark:via-slate-900 dark:to-slate-900 border-2 border-blue-200/80 dark:border-blue-900/50 rounded-3xl hover:border-blue-500 dark:hover:border-blue-500 transition-all group text-left shadow-sm"
                    >
                      <div className="flex items-center gap-4 w-full">
                        <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white group-hover:scale-110 transition-transform shadow-md shadow-blue-500/20">
                          <GraduationCap className="w-8 h-8" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                              Educación Primaria
                            </span>
                            <ChevronRight className="w-5 h-5 text-blue-400 group-hover:translate-x-1 transition-transform" />
                          </div>
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mt-0.5">
                            De 1º a 6º de Primaria (Grupos A, B y C)
                          </span>
                        </div>
                      </div>
                      <div className="mt-4 pt-3 border-t border-blue-100 dark:border-slate-800 w-full flex items-center justify-between text-[11px] font-bold">
                        <span className="text-blue-700 dark:text-blue-300">Progreso de hoy:</span>
                        <span className="bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 px-2.5 py-0.5 rounded-full font-black">
                          {priDone} / {priTotal} aulas listas
                        </span>
                      </div>
                    </button>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* PASO 2: Selección Curso y Letra con Indicador de Aulas Ya Registradas */}
        {step === 2 && (
          <div className="space-y-5 animate-slide-right">
            <div className="space-y-2.5">
              <span className="block text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                1. Selecciona el Curso de {formData.etapa}
              </span>
              <div className="grid grid-cols-3 gap-2.5">
                {cursosDisponibles.map(c => {
                  const letrasArr = appSettings.letras || ["A", "B", "C"];
                  const doneInCourse = letrasArr.filter(l => !!findGroupRecord(formData.etapa, c, l)).length;
                  const allDone = doneInCourse === letrasArr.length;
                  return (
                    <button 
                      key={c} 
                      onClick={() => setFormData(prev => ({ ...prev, curso: c }))} 
                      className={`btn-hover-effect py-3.5 px-2 rounded-2xl font-black text-base transition-all border-2 flex flex-col items-center justify-center gap-1 ${
                        formData.curso === c 
                          ? "bg-gradient-to-br from-blue-600 to-indigo-600 border-blue-600 text-white shadow-lg shadow-blue-500/25" 
                          : allDone
                            ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300"
                            : "bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-blue-400"
                      }`}
                    >
                      <span>{c} {formData.etapa === "Infantil" ? "Inf" : "Pri"}</span>
                      <span className={`text-[9.5px] font-bold px-2 py-0.5 rounded-full ${
                        formData.curso === c
                          ? "bg-white/20 text-white"
                          : doneInCourse > 0
                            ? "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
                            : "bg-slate-100 dark:bg-slate-700/70 text-slate-400"
                      }`}>
                        {doneInCourse}/{letrasArr.length} {allDone ? "✓" : "hoy"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {formData.curso && (
              <div className="space-y-2.5 animate-slide-up pt-1">
                <span className="block text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  2. Toca la Letra / Grupo de {formData.curso}
                </span>
                <div className="grid grid-cols-3 gap-3">
                  {appSettings.letras.map(l => {
                    const reg = findGroupRecord(formData.etapa, formData.curso, l);
                    const totalReg = reg ? (Number(reg.fijos) || 0) + (Number(reg.tickets) || 0) : 0;
                    return (
                      <button 
                        key={l} 
                        onClick={() => { 
                          setFormData(prev => ({ ...prev, letra: l })); 
                          setTimeout(() => setStep(3), 120); 
                        }} 
                        className={`btn-hover-effect py-4 px-2 rounded-2xl border-2 transition-all flex flex-col items-center justify-center gap-1 shadow-sm ${
                          reg
                            ? "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200"
                            : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-blue-500 hover:bg-blue-50/30"
                        }`}
                      >
                        <span className="font-black text-2xl sm:text-3xl leading-none">{l}</span>
                        {reg ? (
                          <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-200/60 dark:bg-emerald-900/60 px-2 py-0.5 rounded-full flex items-center gap-1 mt-1">
                            <Check className="w-3 h-3 stroke-[3]" /> {totalReg} platos
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-400 mt-1">
                            Pendiente
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* PASO 3: Datos de Comensales (Ergonomía Móvil) */}
        {step === 3 && (
          <div className="space-y-5 animate-slide-right">
            {/* Cabecera del formulario del aula con Conmutador Rápido A | B | C */}
            <div className="bg-slate-50/90 dark:bg-slate-800/50 p-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-800 space-y-3">
              <div className="flex justify-between items-center gap-2">
                {/* Botón de Cambiar Clase (Productividad Profesor 1) */}
                <button 
                  onClick={handleClearDefaultClass} 
                  className="flex items-center gap-1 text-[11px] font-extrabold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-all py-1.5 px-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs"
                  title="Cambiar a otro curso o etapa"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-blue-500" />
                  <span>Cursos</span>
                </button>
                
                <div className="text-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-blue-600 dark:text-blue-400 block">
                    {formData.etapa}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 leading-tight">
                    {formData.curso} - Grupo {formData.letra}
                  </h2>
                </div>
                
                {/* Botón de Carga Histórica Rápida "Cargar datos de ayer" (Productividad Profesor 2) */}
                {hasLastSub ? (
                  <button 
                    onClick={handleLoadLastSubmission} 
                    className="flex items-center gap-1 text-[11px] font-extrabold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/50 transition-all py-1.5 px-2.5 bg-blue-50 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-800 shadow-xs"
                    title="Cargar comensales y dietas registradas ayer"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Ayer</span>
                  </button>
                ) : (
                  <div className="w-16"></div>
                )}
              </div>

              {/* Conmutador Rápido de Letra (A | B | C) en 1 toque sin salir de la pantalla */}
              <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                {(appSettings.letras || ["A", "B", "C"]).map(ltr => {
                  const isCurrent = formData.letra === ltr;
                  const isDone = !!findGroupRecord(formData.etapa, formData.curso, ltr);
                  return (
                    <button
                      key={ltr}
                      type="button"
                      onClick={() => {
                        setIsEditing(false);
                        setFormData(prev => ({ ...prev, letra: ltr }));
                      }}
                      className={`py-1.5 px-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                        isCurrent
                          ? "bg-blue-600 text-white shadow-sm"
                          : isDone
                            ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
                            : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200/70 dark:border-slate-800 hover:border-blue-300"
                      }`}
                    >
                      <span>{formData.curso} {ltr}</span>
                      {isDone && (
                        <CheckCircle className={`w-3.5 h-3.5 ${isCurrent ? "text-emerald-200" : "text-emerald-500"}`} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            
            {/* Aviso de última edición si se está corrigiendo un parte existente */}
            {yaRegistrado && isEditing && (
              <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold">
                  <Edit3 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Corrigiendo parte enviado
                    {yaRegistrado.timestamp ? ` a las ${new Date(yaRegistrado.timestamp).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}` : ""}
                    {yaRegistrado.profesorNombre ? ` (${yaRegistrado.profesorNombre})` : ""}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="text-[11px] font-extrabold text-amber-700 dark:text-amber-400 underline shrink-0"
                >
                  Cancelar
                </button>
              </div>
            )}

            {yaRegistrado && !isEditing ? (
               <div className="bg-gradient-to-tr from-blue-50 to-indigo-50/60 dark:from-blue-950/20 dark:to-indigo-950/20 p-5 sm:p-6 rounded-3xl text-center border-blue-200/80 dark:border-blue-900 border-2 animate-scale-up shadow-md">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3 shadow-inner">
                    <CheckCircle className="w-8 h-8"/>
                  </div>
                  <h3 className="font-black text-slate-900 dark:text-white text-lg mb-0.5">Aula ya Registrada Hoy</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Esta clase ya ha enviado su parte de comedor para esta fecha.</p>
                  
                  <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl shadow-sm mb-5 text-left text-xs border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex justify-between border-b dark:border-slate-800 pb-1.5 font-bold">
                      <span className="text-slate-500 dark:text-slate-400">Modalidad de Servicio:</span> 
                      <span className={yaRegistrado.esExcursion ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"}>
                        {yaRegistrado.esExcursion ? `🎒 Excursión Picnic (${yaRegistrado.fechaExcursion || yaRegistrado.fecha})` : "🍽️ Comedor Escolar (Menú Caliente)"}
                      </span>
                    </div>
                    <div className="flex justify-between border-b dark:border-slate-800 pb-1.5">
                      <span className="text-slate-500 dark:text-slate-400 font-medium">Alumnos Fijos:</span> 
                      <strong className="text-slate-800 dark:text-slate-200 text-sm">{yaRegistrado.fijos || 0}</strong>
                    </div>
                    <div className="flex justify-between border-b dark:border-slate-800 pb-1.5">
                      <span className="text-slate-500 dark:text-slate-400 font-medium">Tickets Sueltos:</span> 
                      <strong className="text-slate-800 dark:text-slate-200 text-sm">{yaRegistrado.tickets || 0}</strong>
                    </div>
                    <div className="flex justify-between border-b dark:border-slate-800 pb-1.5">
                      <span className="text-slate-500 dark:text-slate-400 font-medium">Profesor/a:</span> 
                      <strong className="text-slate-800 dark:text-slate-200 text-xs">
                        {yaRegistrado.profesorNombre ? `${yaRegistrado.profesorNombre} (Come hoy • Informativo)` : "No come en comedor"}
                      </strong>
                    </div>
                    {yaRegistrado.especiales && yaRegistrado.especiales.length > 0 && (
                      <div className="border-b dark:border-slate-800 pb-1.5">
                        <span className="text-slate-500 dark:text-slate-400 font-medium block mb-1">Dietas especiales confirmadas:</span> 
                        <div className="flex flex-wrap gap-1">
                          {yaRegistrado.especiales.map((e, idx) => (
                            <span key={idx} className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded text-[10px] font-bold border border-emerald-100 dark:border-emerald-900/40">
                              {e.nombre} ({e.nota})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {yaRegistrado.ausencias && typeof yaRegistrado.ausencias === 'string' && yaRegistrado.ausencias.trim() && (
                      <div className="border-b dark:border-slate-800 pb-1.5">
                        <span className="text-slate-500 dark:text-slate-400 font-medium block mb-1">Alumnos alérgicos ausentes (No preparar):</span> 
                        <span className="text-red-600 dark:text-red-400 font-bold text-[11px]">{yaRegistrado.ausencias}</span>
                      </div>
                    )}
                    {yaRegistrado.observaciones && typeof yaRegistrado.observaciones === 'string' && yaRegistrado.observaciones.trim() && (
                      <div className="border-b dark:border-slate-800 pb-1.5">
                        <span className="text-slate-500 dark:text-slate-400 font-medium block mb-1">Observaciones del aula:</span> 
                        <p className="text-slate-700 dark:text-slate-300 italic font-semibold text-[11px]">"{yaRegistrado.observaciones}"</p>
                      </div>
                    )}
                    {Number(yaRegistrado.catequesis) > 0 && (
                      <div className="flex justify-between border-b dark:border-slate-800 pb-1.5 font-bold text-amber-700 dark:text-amber-400">
                        <span>📖 Alumnos con Catequesis:</span> 
                        <span className="text-sm font-black">{yaRegistrado.catequesis}</span>
                      </div>
                    )}
                    {Number(yaRegistrado.robotica) > 0 && (
                      <div className="flex justify-between border-b dark:border-slate-800 pb-1.5 font-bold text-cyan-700 dark:text-cyan-400">
                        <span>🤖 Alumnos en Robótica (Turno tardío):</span> 
                        <span className="text-sm font-black">{yaRegistrado.robotica}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-extrabold text-blue-700 dark:text-blue-400 pt-1 text-sm">
                      <span>Total Platos a Preparar:</span> 
                      <span className="text-base font-black">{(Number(yaRegistrado.fijos) || 0) + (Number(yaRegistrado.tickets) || 0)}</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <button 
                      type="button"
                      onClick={enableEditMode} 
                      className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black py-3.5 rounded-2xl transition-all flex items-center justify-center gap-2 text-xs shadow-md active:scale-95"
                    >
                      <Edit3 className="w-4 h-4" /> Modificar Datos de esta Aula
                    </button>
                    <button 
                      type="button"
                      onClick={resetForm} 
                      className="w-full py-2.5 bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold rounded-xl border border-slate-200 dark:border-slate-700 transition-all text-xs"
                    >
                      Elegir otro curso
                    </button>
                  </div>
               </div>
            ) : (
              <>
                {/* Checkbox de Excursión y Picnic */}
                <div className="bg-gradient-to-r from-purple-50/40 to-indigo-50/30 dark:from-purple-950/20 dark:to-indigo-950/15 p-4 rounded-2xl border border-purple-200/60 dark:border-purple-900/40 space-y-3">
                  <label className="flex gap-3 items-center text-sm font-bold text-purple-950 dark:text-purple-300 cursor-pointer select-none">
                    <input 
                      type="checkbox" 
                      className="w-5 h-5 accent-purple-600 rounded cursor-pointer" 
                      checked={esExcursion} 
                      onChange={e => setEsExcursion(e.target.checked)}
                    /> 
                    <div className="flex flex-col text-left">
                      <span className="flex items-center gap-1.5 font-black text-purple-800 dark:text-purple-300 text-xs sm:text-sm">
                        🎒 ¿Excursión Escolar (Solicitar Bolsas de Picnic)?
                      </span>
                      <span className="text-[10.5px] text-slate-500 dark:text-slate-400 font-medium">
                        Actívalo si la clase come fuera y necesita picnics preparados por cocina.
                      </span>
                    </div>
                  </label>

                  {esExcursion && (
                    <div className="pl-8 space-y-2 animate-slide-up text-left">
                      <label className="block text-[10px] font-extrabold text-purple-700 dark:text-purple-300 uppercase tracking-wider">
                        Fecha de la Excursión:
                      </label>
                      <input 
                        type="date" 
                        value={fechaExcursion}
                        min={getLocalISODate()}
                        onChange={e => setFechaExcursion(e.target.value)}
                        className="font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-800 rounded-xl px-3 py-2 outline-none cursor-pointer text-xs focus:ring-2 focus:ring-purple-400"
                      />
                    </div>
                  )}
                </div>

                {/* Selector Numérico: Fijos (Optimizado para Pulgar en Móvil) */}
                <div className="bg-gradient-to-br from-blue-50/50 via-white to-slate-50/60 dark:from-slate-800/50 dark:via-slate-900 dark:to-slate-900 p-4 sm:p-5 rounded-2xl border-2 border-blue-200/70 dark:border-slate-800 relative overflow-hidden shadow-xs">
                   <div className="flex justify-between items-center mb-3 relative z-10">
                     <div className="text-left">
                       <span className="font-black text-blue-950 dark:text-blue-200 flex gap-2 items-center text-sm sm:text-base">
                         <Users className="w-5 h-5 text-blue-600 dark:text-blue-400"/>
                         <span>{esExcursion ? "Picnics Alumnos Fijos" : "Fijos (Menú)"}</span>
                       </span>
                       <span className="text-[10.5px] text-slate-500 dark:text-slate-400 font-semibold block">
                         Total de alumnos habituales que comen hoy
                       </span>
                     </div>

                     <div className="flex gap-1.5 sm:gap-2 items-center">
                       <button 
                         type="button"
                         onClick={() => adjustValue("fijos", -1)} 
                         className="btn-hover-effect w-11 h-11 bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-90"
                         aria-label="Restar 1 fijo"
                       >
                         <Minus className="w-5 h-5 stroke-[2.5]" />
                       </button>
                       <input
                         type="number"
                         min="0"
                         max={appSettings.maxComensales}
                         value={formData.fijos}
                         onChange={e => handleInputChange("fijos", e.target.value)}
                         className="w-14 h-11 text-center text-2xl font-black text-blue-700 dark:text-blue-300 bg-blue-50/60 dark:bg-slate-800/90 border border-blue-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                       />
                       <button 
                         type="button"
                         onClick={() => adjustValue("fijos", 1)} 
                         className="btn-hover-effect w-11 h-11 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-md shadow-blue-500/20 active:scale-90"
                         aria-label="Sumar 1 fijo"
                       >
                         <Plus className="w-5 h-5 stroke-[2.5]" />
                       </button>
                     </div>
                   </div>
                   
                   <input 
                     type="range" 
                     min="0" 
                     max={appSettings.maxComensales} 
                     value={Number(formData.fijos) || 0} 
                     onChange={e => handleInputChange("fijos", e.target.value)} 
                     className="w-full cursor-pointer relative z-10 my-1"
                   />
                   <div className="flex justify-between items-center text-[10px] text-slate-400 dark:text-slate-500 mt-1.5 font-bold px-1 flex-wrap gap-1.5">
                     <span>0</span>
                     <div className="flex flex-wrap gap-1.5 justify-center">
                       {lastSubData && Number(lastSubData.fijos) > 0 && (
                         <button
                           type="button"
                           onClick={() => {
                             triggerHaptic(10);
                             setPendingAnomalyConfirm(null);
                             handleInputChange("fijos", Number(lastSubData.fijos));
                           }}
                           className={`px-2 py-0.5 rounded-md text-[10px] font-black transition-all border ${
                             Number(formData.fijos) === Number(lastSubData.fijos)
                               ? "bg-indigo-600 text-white border-indigo-600"
                               : "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100"
                           }`}
                         >
                           ⚡ Igual que ayer ({lastSubData.fijos})
                         </button>
                       )}
                       {[10, 15, 20, 25].filter(n => n <= appSettings.maxComensales).map(preset => (
                         <button
                           key={preset}
                           type="button"
                           onClick={() => { triggerHaptic(10); setPendingAnomalyConfirm(null); handleInputChange("fijos", preset); }}
                           className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold transition-all ${
                             Number(formData.fijos) === preset
                               ? "bg-blue-600 text-white"
                               : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-blue-100"
                           }`}
                         >
                           {preset}
                         </button>
                       ))}
                     </div>
                     <span>Máx: {appSettings.maxComensales}</span>
                   </div>
                </div>
                
                {/* Selector Numérico: Tickets */}
                <div className="bg-gradient-to-br from-amber-50/40 via-white to-orange-50/30 dark:from-amber-950/15 dark:via-slate-900 dark:to-slate-900 p-4 sm:p-5 rounded-2xl border border-amber-200/60 dark:border-amber-900/30 flex justify-between items-center shadow-xs">
                   <div className="text-left">
                     <span className="font-black text-amber-950 dark:text-amber-300 flex gap-2 items-center text-sm sm:text-base">
                       <Ticket className="w-5 h-5 text-amber-600 dark:text-amber-400"/>
                       <span>{esExcursion ? "Picnics con Ticket" : "Tickets Sueltos"}</span>
                     </span>
                     <span className="text-[10.5px] text-slate-500 dark:text-slate-400 font-semibold block">
                       Alumnos eventuales con bono/ticket hoy
                     </span>
                   </div>
                   <div className="flex gap-1.5 sm:gap-2 items-center">
                     <button 
                       type="button"
                       onClick={() => adjustValue("tickets", -1)} 
                       className="btn-hover-effect w-11 h-11 bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-90"
                       aria-label="Restar 1 ticket"
                     >
                       <Minus className="w-5 h-5 stroke-[2.5]" />
                     </button>
                     <input
                       type="number"
                       min="0"
                       max={appSettings.maxComensales}
                       value={formData.tickets}
                       onChange={e => handleInputChange("tickets", e.target.value)}
                       className="w-14 h-11 text-center text-2xl font-black text-amber-700 dark:text-amber-400 bg-amber-50/60 dark:bg-slate-800/90 border border-amber-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-amber-500"
                     />
                     <button 
                       type="button"
                       onClick={() => adjustValue("tickets", 1)} 
                       className="btn-hover-effect w-11 h-11 bg-gradient-to-br from-amber-500 to-orange-500 rounded-2xl flex items-center justify-center text-white shadow-md shadow-amber-500/20 active:scale-90"
                       aria-label="Sumar 1 ticket"
                     >
                       <Plus className="w-5 h-5 stroke-[2.5]" />
                     </button>
                   </div>
                </div>

                {/* Profesor se queda */}
                <div className="bg-blue-50/25 dark:bg-blue-950/10 p-4 sm:p-5 rounded-2xl border border-blue-200/50 dark:border-blue-900/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-blue-950 dark:text-blue-300 flex gap-2 items-center text-xs sm:text-sm text-left">
                      <UserCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
                      <span>¿El profesor/a come hoy en el comedor? <span className="text-[10px] text-slate-400 font-semibold">(+0 platos)</span></span>
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input 
                        type="checkbox" 
                        className="sr-only peer" 
                        checked={formData.profesorSeQueda} 
                        onChange={(e) => setFormData(prev => ({ ...prev, profesorSeQueda: e.target.checked }))} 
                      />
                      <div className="w-11 h-6 bg-slate-200 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 dark:after:border-slate-600 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>
                  {formData.profesorSeQueda && (
                    <div className="animate-slide-up">
                      <input 
                        type="text" 
                        placeholder="Nombre completo del profesor/a" 
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-blue-300 dark:focus:ring-blue-900 text-slate-800 dark:text-slate-100 text-sm font-semibold shadow-inner" 
                        value={formData.profesorNombre} 
                        onChange={(e) => setFormData(prev => ({ ...prev, profesorNombre: e.target.value }))} 
                      />
                    </div>
                  )}
                </div>

                {/* Actividades Extra (Dinámicas: Catequesis / Robótica) */}
                {activeActivitiesForClass.length > 0 && (
                  <div className="bg-gradient-to-br from-amber-50/40 via-white to-cyan-50/30 dark:from-slate-800/40 dark:via-slate-900 dark:to-slate-900 p-4 sm:p-5 rounded-2xl border-2 border-amber-200/70 dark:border-slate-800 space-y-3 shadow-xs">
                    <h3 className="text-xs font-black text-amber-800 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      <span>Actividades del Día en {formData.curso} {formData.letra}</span>
                    </h3>
                    
                    {activeActivitiesForClass.map(act => {
                      const IconComponent = LucideReact[act.icon] || BookOpen;
                      return (
                        <div key={act.id} className="space-y-2">
                          <div className="flex justify-between bg-white dark:bg-slate-800/80 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 items-center shadow-xs">
                            <span className="flex gap-2 text-sm font-black text-slate-800 dark:text-slate-100 items-center">
                              <IconComponent className="w-5 h-5 text-blue-600 dark:text-blue-400"/> {act.nombre}
                            </span>
                            <div className="flex items-center gap-2">
                              <button 
                                type="button"
                                onClick={() => adjustValue(act.id, -1)} 
                                className="btn-hover-effect w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center text-sm shadow-xs"
                              >
                                <Minus className="w-4 h-4 stroke-[2.5]" />
                              </button>
                              <input 
                                type="number"
                                min="0"
                                max={appSettings.maxComensales}
                                value={formData[act.id] !== undefined ? formData[act.id] : 0}
                                onChange={e => handleInputChange(act.id, e.target.value)}
                                className="w-13 h-10 py-1 text-center font-black text-lg text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 shadow-inner"
                              />
                              <button 
                                type="button"
                                onClick={() => adjustValue(act.id, 1)} 
                                className="btn-hover-effect w-10 h-10 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center text-sm shadow-md shadow-blue-500/20"
                              >
                                <Plus className="w-4 h-4 stroke-[2.5]" />
                              </button>
                            </div>
                          </div>
                          {act.id === "robotica" && (
                            <div className="text-[11px] font-medium text-cyan-900 dark:text-cyan-200 bg-cyan-50/90 dark:bg-cyan-950/40 p-2.5 rounded-xl border border-cyan-200/70 dark:border-cyan-800/50 text-left">
                              🤖 <strong>Turno tardío:</strong> Van a robótica y comen más tarde en el comedor. Recuerda que <span className="underline">debes contarlos</span> en el total de comensales (Fijos).
                            </div>
                          )}
                          {act.id === "catequesis" && (
                            <div className="text-[11px] font-medium text-amber-900 dark:text-amber-200 bg-amber-50/90 dark:bg-amber-950/40 p-2.5 rounded-xl border border-amber-200/70 dark:border-amber-800/60 text-left">
                              📖 <strong>Catequesis ({formData.curso === "4º" ? "Lunes en 4º" : "Martes en 3º"}):</strong> Pon cuántos de los comensales tienen catequesis hoy. Recuerda que <span className="underline">ya deben estar incluidos</span> en el número total de comensales de arriba.
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Sección Alergias y Dietas (Roster permanente e interactivo - Mejora 1) */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="font-black text-slate-800 dark:text-slate-200 flex items-center gap-2 text-xs sm:text-sm uppercase tracking-wide">
                      <Salad className="w-5 h-5 text-emerald-600 dark:text-emerald-400"/> Dietas Especiales y Alergias
                    </h3>
                    {rosterAlumnos.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60 font-extrabold px-2 py-0.5 rounded-full">
                          {rosterAlumnos.length - rosterAbsentes.length} comen
                        </span>
                        {rosterAbsentes.length > 0 && (
                          <span className="text-[10px] bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200/60 dark:border-red-800/60 font-extrabold px-2 py-0.5 rounded-full">
                            {rosterAbsentes.length} faltan
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  
                  {/* Listado Roster Estable de esta clase (Mobile-First Ergonomía) */}
                  {rosterAlumnos.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="block text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                          Alumnos registrados con dietas / alergias ({rosterAlumnos.length})
                        </span>
                      </div>

                      {rosterAlumnos.map(student => {
                        const att = attendance[student.id] || {};
                        const currentOption = att.option || (att.asiste !== undefined ? (att.asiste ? (esExcursion ? "picnic" : "comedor") : "falta") : (student.tipoHabitual === "fijo" ? (esExcursion ? "picnic" : "comedor") : "falta"));
                        const isAttending = currentOption === "comedor" || currentOption === "ticket" || currentOption === "picnic";
                        const isAbsent = currentOption === "falta";
                        const isExpanded = !!expandedStudentOptions[student.id];

                        const noteLower = (student.nota || "").toLowerCase();
                        const isCritical = noteLower.includes("adrenalina") || 
                                           noteLower.includes("grave") || 
                                           noteLower.includes("estilsona") ||
                                           noteLower.includes("altellus") ||
                                           noteLower.includes("jext") ||
                                           noteLower.includes("anapen");

                        return (
                          <div 
                            key={student.id} 
                            className={`p-3.5 sm:p-4 rounded-2xl border-2 transition-all duration-200 shadow-sm ${
                              isCritical 
                                ? "bg-red-50/50 dark:bg-red-950/20 border-red-300 dark:border-red-800/70" 
                                : isAttending
                                  ? "bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-300 dark:border-emerald-800/60"
                                  : "bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-75"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <div className="flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-black text-sm sm:text-base text-slate-800 dark:text-slate-100">
                                    {student.nombre}
                                  </span>
                                  {isCritical && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-black bg-red-500 text-white animate-pulse shadow-sm">
                                      <AlertTriangle className="w-3 h-3" /> ALERTA GRAVE
                                    </span>
                                  )}
                                  {student.dietaBlanda && (
                                    <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                                      Dieta Blanda
                                    </span>
                                  )}
                                  {student.tipoHabitual === "no_comedor" && (
                                    <span className="px-2 py-0.5 rounded-full text-[9.5px] font-semibold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                      No Habitual
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1 flex items-start gap-1.5">
                                  <Salad className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                                  <span>{student.nota || "Dieta Especial asignada"}</span>
                                </div>
                              </div>

                              {/* Botón para expandir Ticket / Picnic si se requiere */}
                              <button
                                type="button"
                                onClick={() => toggleExpandOptions(student.id)}
                                className={`p-1.5 px-2 rounded-lg text-[11px] font-bold transition-all ${
                                  isExpanded || currentOption === "ticket" || currentOption === "picnic"
                                    ? "bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                                    : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                }`}
                                title="Opciones avanzadas (Ticket o Picnic)"
                              >
                                {currentOption === "ticket" ? "🏷️ Ticket" : currentOption === "picnic" ? "🎒 Picnic" : "⚙️ Más"}
                              </button>
                            </div>

                            {/* Selector Principal Binario Táctil (Objetivo de toque: 48px de altura) */}
                            <div className="grid grid-cols-2 gap-2 mt-2.5">
                              <button
                                type="button"
                                onClick={() => updateStudentAttendanceOption(student.id, esExcursion ? "picnic" : "comedor")}
                                className={`h-12 py-2.5 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-95 select-none ${
                                  isAttending
                                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30 ring-2 ring-emerald-500/20"
                                    : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100"
                                }`}
                              >
                                <Check className="w-4 h-4 sm:w-5 sm:h-5 stroke-[3]" />
                                <span>COME HOY</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => updateStudentAttendanceOption(student.id, "falta")}
                                className={`h-12 py-2.5 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-95 select-none ${
                                  isAbsent
                                    ? "bg-red-500 text-white shadow-md shadow-red-500/30 ring-2 ring-red-500/20"
                                    : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100"
                                }`}
                              >
                                <X className="w-4 h-4 sm:w-5 sm:h-5 stroke-[3]" />
                                <span>FALTA</span>
                              </button>
                            </div>

                            {/* Opciones secundarias expandibles (Ticket / Picnic) */}
                            {isExpanded && (
                              <div className="mt-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-800 flex gap-2 justify-end animate-slide-up">
                                <span className="text-[10px] font-bold text-slate-400 self-center uppercase mr-auto">Tipo de servicio:</span>
                                <button
                                  type="button"
                                  onClick={() => updateStudentAttendanceOption(student.id, "ticket")}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    currentOption === "ticket"
                                      ? "bg-amber-500 text-white shadow-sm font-black"
                                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
                                  }`}
                                >
                                  🏷️ Ticket Suelto
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateStudentAttendanceOption(student.id, "picnic")}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    currentOption === "picnic"
                                      ? "bg-purple-600 text-white shadow-sm font-black"
                                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
                                  }`}
                                >
                                  🎒 Bolsa Picnic
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Listado Dietas Temporales de Hoy */}
                  {manualEspeciales.length > 0 && (
                    <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="block text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Dietas ocasionales de hoy</span>
                      {manualEspeciales.map(esp => (
                        <div key={esp.id} className="flex justify-between items-center bg-blue-50/30 dark:bg-blue-950/10 p-3 rounded-xl border border-blue-100/40 dark:border-blue-900/30 animate-scale-up">
                          <div>
                            <div className="font-bold text-sm text-slate-800 dark:text-slate-200">{esp.nombre}</div>
                            <div className="text-[11px] text-blue-700 dark:text-blue-400 font-medium flex items-center gap-1.5 flex-wrap mt-0.5">
                              {esp.dietaBlanda && <span className="bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 px-1.5 py-0.5 rounded text-[9px] uppercase font-bold">Blanda</span>}
                              <span>{esp.nota}</span>
                            </div>
                          </div>
                          <button 
                            onClick={() => removeManualEspecial(esp.id)} 
                            className="p-1.5 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg text-slate-400 hover:text-red-500 transition-colors"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4"/>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {/* Formulario Añadir Alumno Temporal */}
                  {!showSpecialForm ? (
                    <button 
                      onClick={() => setShowSpecialForm(true)} 
                      className="w-full py-3 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500 hover:text-blue-600 hover:border-blue-400 dark:hover:text-blue-400 dark:hover:border-blue-800 transition-all font-bold flex justify-center items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <Plus className="w-4 h-4"/> Añadir Alumno Temporal (Sólo para hoy)
                    </button>
                  ) : (
                    <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl space-y-3 border border-blue-100 dark:border-blue-950/50 animate-slide-up">
                      <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-bold text-xs">
                        <Info className="w-3.5 h-3.5"/> Dieta Ocasional (No se guarda en Ajustes)
                      </div>
                      
                      <input 
                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg outline-none text-sm text-slate-800 dark:text-slate-100" 
                        placeholder="Nombre completo (Ej: Lucas)" 
                        value={nuevoEspecial.nombre} 
                        onChange={e => setNuevoEspecial(prev => ({ ...prev, nombre: e.target.value }))}
                      />
                      
                      <div className="flex flex-col gap-2">
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Alergias comunes</span>
                        <div className="flex flex-wrap gap-1.5">
                          {["Gluten", "Lactosa", "Huevo", "Frutos Secos", "Pescado"].map(tag => {
                            const active = nuevoEspecial.alergias.includes(tag);
                            return (
                              <button 
                                key={tag} 
                                type="button" 
                                onClick={() => toggleAlergiaTag(tag)}
                                className={`text-[10.5px] px-2.5 py-1 rounded-full font-semibold border transition-all ${
                                  active 
                                    ? "bg-blue-600 border-blue-600 text-white shadow-sm" 
                                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                                }`}
                              >
                                {tag}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <input 
                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg outline-none text-sm text-slate-800 dark:text-slate-100" 
                        placeholder="Otra alergia o especificación adicional..." 
                        value={nuevoEspecial.nota} 
                        onChange={e => setNuevoEspecial(prev => ({ ...prev, nota: e.target.value }))}
                      />
                      
                      <label className="flex gap-2 items-center text-xs font-bold text-slate-600 dark:text-slate-400 cursor-pointer bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 w-fit select-none">
                        <input 
                          type="checkbox" 
                          className="w-4 h-4 accent-green-600 rounded" 
                          checked={nuevoEspecial.dietaBlanda} 
                          onChange={e => setNuevoEspecial(prev => ({ ...prev, dietaBlanda: e.target.checked }))}
                        /> 
                        <span>Requiere Dieta Blanda (Pechuga, patata hervida, etc.)</span>
                      </label>
                      
                      <div className="flex gap-2 pt-2">
                        <button 
                          type="button"
                          onClick={() => { setShowSpecialForm(false); setNuevoEspecial({ nombre: "", dietaBlanda: false, nota: "", alergias: [] }); }} 
                          className="flex-1 py-2 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg font-bold text-slate-500 text-xs transition-colors"
                        >
                          Cancelar
                        </button>
                        <button 
                          type="button"
                          onClick={addManualEspecial} 
                          className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-md shadow-blue-500/10 text-xs transition-all"
                        >
                          Añadir Alumno
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* SECCIÓN 1: ALÉRGICOS AUSENTES HOY */}
                <div className="bg-orange-50/20 dark:bg-orange-950/5 p-5 rounded-2xl border border-orange-200/40 dark:border-orange-900/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-orange-800 dark:text-orange-400 flex items-center gap-2 text-xs uppercase tracking-wide">
                      <UserX className="w-4 h-4 text-orange-600" /> Alumnos Alérgicos Ausentes Hoy (No preparar ración)
                    </h3>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300">
                      {rosterAbsentes.length} ausentes
                    </span>
                  </div>
                  
                  {rosterAbsentes.length > 0 ? (
                    <div className="bg-white dark:bg-slate-900 border border-orange-200 dark:border-orange-900/40 rounded-xl p-3 text-xs font-semibold text-orange-800 dark:text-orange-300 flex items-start gap-2 animate-scale-up">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-orange-500 mt-0.5" />
                      <div>
                        <span className="block font-bold">Faltan hoy (no se preparará menú especial):</span>
                        <ul className="list-disc list-inside mt-1 font-medium space-y-0.5">
                          {rosterAbsentes.map((ra, idx) => <li key={idx}>{ra}</li>)}
                        </ul>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 dark:text-slate-400 italic bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200/60 dark:border-slate-800">
                      Todos los alumnos alérgicos habituales de esta clase están marcados como presentes.
                    </div>
                  )}
                </div>

                {/* SECCIÓN 2: OBSERVACIONES GENERALES E INCIDENCIAS */}
                <div className="bg-blue-50/20 dark:bg-blue-950/5 p-5 rounded-2xl border border-blue-200/40 dark:border-blue-900/30 space-y-2.5">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-blue-900 dark:text-blue-300 flex items-center gap-2 text-xs uppercase tracking-wide">
                      <Info className="w-4 h-4 text-blue-600" /> Observaciones del Día e Incidencias (Informativo)
                    </h3>
                    <a 
                      href="https://comedorcsb-incidencias.vercel.app/" 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-100/70 dark:bg-amber-950/60 hover:bg-amber-200/70 px-2 py-0.5 rounded-md transition-colors flex items-center gap-1 shadow-sm"
                      title="Abrir portal de Incidencias en nueva pestaña"
                    >
                      <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                      <span>Gestión Incidencias</span>
                      <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                    </a>
                  </div>
                  <textarea 
                    className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-950 outline-none text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 transition-shadow"
                    placeholder="Escribe aquí observaciones generales para cocina (Ej: Salen 15 minutos antes por actividad escolar, recogida en comedor...)"
                    rows={2}
                    value={manualAusencias}
                    onChange={(e) => setManualAusencias(e.target.value)}
                    aria-label="Observaciones generales para cocina"
                  />
                </div>

                {/* RECORDAR CLASE CHECKBOX (Productividad Profesor 1) */}
                <div className="px-2 py-1 flex items-center gap-2 select-none">
                  <input 
                    type="checkbox" 
                    id="recordarClaseChk" 
                    checked={recordarClase} 
                    onChange={e => setRecordarClase(e.target.checked)} 
                    className="w-4 h-4 accent-blue-600 rounded border-slate-300 cursor-pointer"
                  />
                  <label htmlFor="recordarClaseChk" className="text-xs font-bold text-slate-600 dark:text-slate-400 cursor-pointer flex items-center gap-1">
                    <Bookmark className="w-3.5 h-3.5 text-blue-500" />
                    <span>Recordar esta clase por defecto en este móvil/dispositivo</span>
                  </label>
                </div>

                {/* HISTORIAL RECIENTE DEL AULA (Productividad Profesor 4) */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900">
                  <button 
                    type="button" 
                    onClick={() => setShowHistory(!showHistory)} 
                    className="w-full px-5 py-4 flex justify-between items-center text-left font-bold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wide hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <History className="w-4 h-4 text-blue-500" />
                      <span>Historial reciente de esta clase ({formData.curso} {formData.letra})</span>
                    </span>
                    {showHistory ? <ChevronUp className="w-4 h-4"/> : <ChevronDown className="w-4 h-4"/>}
                  </button>
                  
                  {showHistory && (
                    <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-950/5 text-xs animate-slide-up">
                      {historyLoading ? (
                        <div className="py-8 text-center text-slate-400 animate-pulse">Cargando registros anteriores...</div>
                      ) : classHistory.length === 0 ? (
                        <div className="py-8 text-center text-slate-400 italic">No hay registros previos cargados.</div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                                <th className="pb-2">Fecha</th>
                                <th className="pb-2 text-center">Fijos</th>
                                <th className="pb-2 text-center">Tickets</th>
                                <th className="pb-2 text-center">Total</th>
                                <th className="pb-2">Observaciones</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                              {classHistory.map(hist => (
                                <tr key={hist.id} className="text-slate-700 dark:text-slate-300">
                                  <td className="py-2.5 font-bold text-slate-800 dark:text-slate-200">
                                    {new Date(hist.fecha + "T12:00:00").toLocaleDateString("es-ES", { day: 'numeric', month: 'short' })}
                                  </td>
                                  <td className="py-2.5 text-center">{hist.fijos}</td>
                                  <td className="py-2.5 text-center">{hist.tickets}</td>
                                  <td className="py-2.5 text-center font-bold text-blue-600 dark:text-blue-400">{hist.total}</td>
                                  <td className="py-2.5 max-w-[150px] truncate text-[11px] text-slate-500 dark:text-slate-400" title={hist.ausencias}>
                                    {hist.ausencias || "-"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Validaciones inteligentes anti-errores en tiempo real */}
                {(especialesCount > currentTotal || (Number(formData.catequesis) || 0) > currentTotal || pendingAnomalyConfirm) && (
                  <div className="space-y-2 animate-fade-in">
                    {especialesCount > currentTotal && (
                      <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left">
                        <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200 font-bold">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <span>
                            Hay <strong>{especialesCount}</strong> dietas especiales marcadas como COME HOY, pero el total de platos es <strong>{currentTotal}</strong>.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic(10);
                            handleInputChange("fijos", Math.max(Number(formData.fijos) || 0, especialesCount - (Number(formData.tickets) || 0)));
                          }}
                          className="self-start sm:self-center px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-black rounded-xl shrink-0 active:scale-95 transition-all"
                        >
                          Ajustar a {especialesCount}
                        </button>
                      </div>
                    )}

                    {(Number(formData.catequesis) || 0) > currentTotal && (
                      <div className="bg-orange-50 dark:bg-orange-950/30 border border-orange-300 dark:border-orange-800 rounded-2xl p-3 flex items-start gap-2 text-xs text-orange-900 dark:text-orange-200 font-bold text-left">
                        <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                        <span>
                          Has indicado <strong>{formData.catequesis}</strong> en Catequesis, más que el total de comensales (<strong>{currentTotal}</strong>). Recuerda incluirlos arriba.
                        </span>
                      </div>
                    )}

                    {pendingAnomalyConfirm && (
                      <div className="bg-blue-50 dark:bg-blue-950/40 border-2 border-blue-400 dark:border-blue-700 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-left">
                        <div className="text-xs text-blue-950 dark:text-blue-200 font-bold">
                          ⚡ En el último parte fueron <strong>{pendingAnomalyConfirm.lastTotal}</strong> platos y hoy has puesto <strong>{pendingAnomalyConfirm.currentTotal}</strong>. ¿Es correcto?
                        </div>
                        <div className="flex gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPendingAnomalyConfirm(null)}
                            className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-bold rounded-xl"
                          >
                            Revisar
                          </button>
                          <button
                            type="button"
                            onClick={handleSubmit}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black rounded-xl shadow-sm active:scale-95"
                          >
                            Sí, enviar {pendingAnomalyConfirm.currentTotal}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-5 pb-28 sm:pb-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex justify-between items-center mb-4 px-2">
                    <span className="font-bold text-slate-500 dark:text-slate-400 text-sm">{esExcursion ? "Total picnics solicitados:" : "Platos de asistencia total:"}</span>
                    <div className="flex items-center gap-2">
                      {especialesCount > 0 && (
                        <span className="text-xs font-black text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-xl">
                          🥗 {especialesCount} {especialesCount === 1 ? "especial" : "especiales"}
                        </span>
                      )}
                      <span className="text-3xl font-black text-slate-800 dark:text-slate-100">{currentTotal}</span>
                    </div>
                  </div>
                  
                  <button 
                    onClick={handleSubmit} 
                    disabled={sending} 
                    className="w-full bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 text-white font-bold py-4 rounded-xl shadow-lg active:scale-95 transition-all disabled:opacity-75 disabled:cursor-not-allowed flex justify-center items-center gap-2 text-sm uppercase tracking-wider"
                  >
                    {sending ? <RefreshCw className="animate-spin w-5 h-5"/> : <CheckCircle className="w-5 h-5"/>}
                    {sending ? "Guardando Registro..." : (isEditing ? "Confirmar Modificaciones" : (esExcursion ? "Solicitar Picnics a Cocina" : "Enviar Asistencia a Cocina"))}
                  </button>
                </div>

                {/* Barra Flotante Inferior Ergonómica (Encima de la barra móvil nativa para cero solapamiento) */}
                <div className="fixed bottom-[62px] sm:bottom-0 left-0 right-0 p-2.5 sm:p-3 sm:pb-safe-bottom bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800/80 z-30 shadow-[0_-6px_24px_rgba(15,23,42,0.1)] print:hidden">
                  <div className="max-w-xl mx-auto flex items-center gap-3">
                    <div className="flex flex-col min-w-[100px] pl-1 text-left">
                      <span className="text-[9.5px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        {formData.curso} {formData.letra} • Total Platos
                      </span>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl font-black text-slate-900 dark:text-slate-100 leading-none">{currentTotal}</span>
                        <span className="text-[10px] font-bold text-slate-400">({formData.fijos || 0}F+{formData.tickets || 0}T)</span>
                        {especialesCount > 0 && (
                          <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded-md">
                            {especialesCount} esp
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={sending}
                      onClick={handleSubmit}
                      className="flex-1 h-13 py-3.5 px-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs sm:text-sm rounded-2xl shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-75 disabled:cursor-not-allowed"
                    >
                      {sending ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Guardando...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>{isEditing ? "CONFIRMAR MODIFICACIONES" : (esExcursion ? "SOLICITAR PICNICS" : (currentTotal > 0 && !hasLastSub ? "ENVIAR A COCINA" : "⚡ CONFIRMAR ASISTENCIA"))}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {activeEasterEgg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-fade-in">
          <div className="glass-panel max-w-md w-full p-8 rounded-3xl border-2 border-amber-400 dark:border-amber-500/80 shadow-[0_0_30px_rgba(251,191,36,0.3)] dark:shadow-[0_0_40px_rgba(251,191,36,0.15)] text-center relative overflow-hidden animate-scale-up">
            {/* Resplandor de fondo */}
            <div className="absolute -top-20 -left-20 w-40 h-40 bg-amber-400/20 rounded-full blur-3xl"></div>
            <div className="absolute -bottom-20 -right-20 w-40 h-40 bg-blue-500/15 rounded-full blur-3xl"></div>
            
            <div className="w-16 h-16 bg-amber-100 dark:bg-amber-950/35 text-amber-600 dark:text-amber-400 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner border border-amber-200/50 dark:border-amber-900/50">
              <Award className="w-8 h-8 animate-pulse" />
            </div>
            
            <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-2 tracking-tight">
              {activeEasterEgg.titulo}
            </h3>
            
            <p className="text-amber-700 dark:text-amber-400 font-extrabold text-sm uppercase tracking-wider mb-4 animate-pulse">
              {activeEasterEgg.mensaje}
            </p>
            
            <div className="bg-amber-50/50 dark:bg-amber-950/15 border border-amber-100 dark:border-amber-900/50 p-4.5 rounded-2xl mb-6 text-slate-600 dark:text-slate-300 text-xs leading-relaxed italic relative">
              <span className="text-4xl text-amber-300 dark:text-amber-800/40 font-serif absolute -top-2 left-2 select-none">“</span>
              <span className="relative z-10">{activeEasterEgg.cita}</span>
              <span className="text-4xl text-amber-300 dark:text-amber-800/40 font-serif absolute -bottom-6 right-2 select-none">”</span>
            </div>
            
            <button
              type="button"
              onClick={() => setActiveEasterEgg(null)}
              className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-amber-500/20 active:scale-95 transition-all text-xs uppercase tracking-wider"
            >
              Amén / Continuar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// VISTA COCINA (ADMINISTRACIÓN)
function AdminView({ registros, selectedDate, setSelectedDate, loading, dataError, onRetry, appSettings, showToast, db, setView, setSettingsInitialTab, onOpenMenu, onJumpToClass }) {
  const [activeTab, setActiveTab] = useState("daily"); // "daily" | "trends" | "monthly"
  const [kitchenMode, setKitchenMode] = useState("simple"); // "simple" | "detailed"
  const [kioskMode, setKioskMode] = useState(false); // Modo Pantalla de Cocina (cifras grandes + Wake Lock)
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef(null);
  const [upcomingExcursions, setUpcomingExcursions] = useState([]);
  const [platedMap, setPlatedMap] = useState({});
  const [showClasses, setShowClasses] = useState(false);
  const [showDietDetail, setShowDietDetail] = useState(true); // Abierto por defecto para que Cocina vea dietas blandas, alergias y ausencias de inmediato
  const [dietStageFilter, setDietStageFilter] = useState("all"); // "all" | "Infantil" | "Primaria"
  const [showObservations, setShowObservations] = useState(false);

  const scrollToDietDetail = (stage = null) => {
    setShowDietDetail(true);
    if (stage) setDietStageFilter(stage);
    setTimeout(() => {
      const el = document.getElementById("ficha-dietas-cocina");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };
  const [showPendingClasses, setShowPendingClasses] = useState(false);
  const [historyData, setHistoryData] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [roster, setRoster] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  // Cargar checklist de bandejas emplatadas para la fecha seleccionada
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`comedor_plated_${selectedDate}`);
      setPlatedMap(saved ? JSON.parse(saved) : {});
    } catch (e) {
      setPlatedMap({});
    }
  }, [selectedDate]);

  const togglePlated = (key) => {
    triggerHaptic(10);
    setPlatedMap(prev => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(`comedor_plated_${selectedDate}`, JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };

  const resetPlated = () => {
    setPlatedMap({});
    try {
      localStorage.removeItem(`comedor_plated_${selectedDate}`);
    } catch (e) {}
    showToast("Checklist de emplatado reiniciado.", "info");
  };

  // Screen Wake Lock cuando está activo el Modo Pantalla de Cocina
  useEffect(() => {
    let active = true;
    const acquireWakeLock = async () => {
      if (!kioskMode) {
        if (wakeLockRef.current) {
          try { await wakeLockRef.current.release(); } catch (e) {}
          wakeLockRef.current = null;
        }
        if (active) setWakeLockActive(false);
        return;
      }
      if (typeof navigator !== "undefined" && navigator.wakeLock && navigator.wakeLock.request) {
        try {
          const lock = await navigator.wakeLock.request("screen");
          if (!active) {
            try { await lock.release(); } catch (e) {}
            return;
          }
          wakeLockRef.current = lock;
          setWakeLockActive(true);
          lock.addEventListener("release", () => {
            if (active) setWakeLockActive(false);
          });
        } catch (e) {
          if (active) setWakeLockActive(false);
        }
      }
    };
    acquireWakeLock();
    return () => {
      active = false;
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [kioskMode]);

  // Radar de Próximas Excursiones / Picnics en los próximos 7 días
  useEffect(() => {
    if (!db || activeTab !== "daily") return;
    let cancelled = false;
    const fetchUpcomingPicnics = async () => {
      try {
        const base = new Date(selectedDate + "T12:00:00");
        const startNext = new Date(base);
        startNext.setDate(startNext.getDate() + 1);
        const endNext = new Date(base);
        endNext.setDate(endNext.getDate() + 7);
        const startStr = getLocalISODate(startNext);
        const endStr = getLocalISODate(endNext);

        const q = query(
          collection(db, "registros_diarios"),
          where("fecha", ">=", startStr),
          where("fecha", "<=", endStr)
        );
        const snap = await getDocs(q);
        if (cancelled) return;
        const grouped = {};
        snap.docs.forEach(d => {
          const r = d.data();
          if (r.esExcursion || r.modalidad === "picnic") {
            const f = r.fecha;
            if (!grouped[f]) grouped[f] = { fecha: f, totalPicnics: 0, especiales: 0, clases: [] };
            const tot = (Number(r.fijos) || 0) + (Number(r.tickets) || 0);
            grouped[f].totalPicnics += tot;
            grouped[f].especiales += (r.especiales ? r.especiales.length : 0);
            grouped[f].clases.push(`${r.curso} ${r.letra} (${tot})`);
          }
        });
        const list = Object.values(grouped).sort((a, b) => a.fecha.localeCompare(b.fecha));
        setUpcomingExcursions(list);
      } catch (err) {
        console.warn("No se pudieron cargar próximos picnics:", err);
      }
    };
    fetchUpcomingPicnics();
    return () => { cancelled = true; };
  }, [db, selectedDate, activeTab]);

  // Monitor de recepción de partes por aula en el día seleccionado
  const receptionStatus = useMemo(() => {
    const letrasList = appSettings?.letras || ["A", "B", "C"];
    const cursosInf = appSettings?.cursosInfantil || ["1º", "2º", "3º"];
    const cursosPri = appSettings?.cursosPrimaria || ["1º", "2º", "3º", "4º", "5º", "6º"];
    const sentSet = new Set(registros.map(r => `${r.etapa}_${r.curso}_${r.letra}`));

    const pendingInfantil = [];
    cursosInf.forEach(c => {
      letrasList.forEach(l => {
        if (!sentSet.has(`Infantil_${c}_${l}`)) pendingInfantil.push({ etapa: "Infantil", curso: c, letra: l, label: `${c} ${l}` });
      });
    });

    const pendingPrimaria = [];
    cursosPri.forEach(c => {
      letrasList.forEach(l => {
        if (!sentSet.has(`Primaria_${c}_${l}`)) pendingPrimaria.push({ etapa: "Primaria", curso: c, letra: l, label: `${c} ${l}` });
      });
    });

    const totalExpected = (cursosInf.length + cursosPri.length) * letrasList.length;
    const totalSent = totalExpected - (pendingInfantil.length + pendingPrimaria.length);
    const pct = totalExpected > 0 ? Math.round((totalSent / totalExpected) * 100) : 0;

    return {
      totalExpected,
      totalSent,
      pct,
      pendingInfantil,
      pendingPrimaria,
      allDone: totalSent >= totalExpected && totalExpected > 0
    };
  }, [registros, appSettings]);

  // Buscador en tiempo real para Cocina y Dirección
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    const matches = [];

    registros.forEach(r => {
      const classStr = `${r.etapa} ${r.curso} ${r.letra}`.toLowerCase();
      const teacherStr = (r.profesorNombre || "").toLowerCase();
      const ausenciasStr = (r.ausencias || "").toLowerCase();

      (r.especiales || []).forEach(e => {
        if (e.nombre.toLowerCase().includes(q) || (e.nota && e.nota.toLowerCase().includes(q))) {
          matches.push({
            type: "especial",
            nombre: e.nombre,
            clase: `${r.curso} ${r.letra}`,
            etapa: r.etapa,
            nota: e.nota || (e.dietaBlanda ? "Dieta Blanda" : "Dieta Especial"),
            dietaBlanda: e.dietaBlanda,
            option: e.option || (r.esExcursion ? "picnic" : "comedor")
          });
        }
      });

      if (classStr.includes(q) || teacherStr.includes(q) || ausenciasStr.includes(q)) {
        matches.push({
          type: "clase",
          clase: `${r.curso} ${r.letra}`,
          etapa: r.etapa,
          total: (Number(r.fijos) || 0) + (Number(r.tickets) || 0),
          profesor: r.profesorNombre,
          ausencias: r.ausencias
        });
      }
    });

    return matches;
  }, [registros, searchQuery]);

  // Estados para resumen mensual
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${d.getFullYear()}-${mm}`;
  });
  const [monthlyRegistros, setMonthlyRegistros] = useState([]);
  const [loadingMonthly, setLoadingMonthly] = useState(false);

  // Suscribirse a alumnos_especiales en tiempo real
  useEffect(() => {
    const q = query(collection(db, "alumnos_especiales"));
    const unsubscribe = onSnapshot(q, (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setRoster(data);
    }, (err) => {
      console.error("Error cargando Roster en AdminView:", err);
    });
    return () => unsubscribe();
  }, [db]);

  const stats = useMemo(() => {
    let totInfComedor = 0, totPriComedor = 0;
    let totInfPicnic = 0, totPriPicnic = 0;
    let totInfTickets = 0, totPriTickets = 0;
    let totTickets = 0;
    const infantil = [];
    const primaria = [];
    let totalDietas = 0;
    let totalAusencias = 0;

    let totInfComedorEstandar = 0, totInfComedorEspecial = 0;
    let totPriComedorEstandar = 0, totPriComedorEspecial = 0;
    let totInfPicnicEstandar = 0, totInfPicnicEspecial = 0;
    let totPriPicnicEstandar = 0, totPriPicnicEspecial = 0;

    registros.forEach(r => {
      const fijos = Number(r.fijos) || 0;
      const tickets = Number(r.tickets) || 0;
      const t = fijos + tickets;
      
      totTickets += tickets;

      const specialsCount = r.especiales ? r.especiales.length : 0;

      let classComedor = 0;
      let classPicnic = 0;

      if (r.esExcursion) {
        classPicnic = t;
        classComedor = 0;
      } else {
        classComedor = t;
        classPicnic = 0;
      }

      const classComedorEstandar = r.esExcursion ? 0 : Math.max(0, t - specialsCount);
      const classComedorEspecial = r.esExcursion ? 0 : Math.min(t, specialsCount);
      
      const classPicnicEstandar = r.esExcursion ? Math.max(0, t - specialsCount) : 0;
      const classPicnicEspecial = r.esExcursion ? Math.min(t, specialsCount) : 0;

      if (r.etapa === "Infantil") {
        totInfTickets += tickets;
        totInfComedor += classComedor;
        totInfPicnic += classPicnic;
        totInfComedorEstandar += classComedorEstandar;
        totInfComedorEspecial += classComedorEspecial;
        totInfPicnicEstandar += classPicnicEstandar;
        totInfPicnicEspecial += classPicnicEspecial;
        infantil.push(r);
      } else {
        totPriTickets += tickets;
        totPriComedor += classComedor;
        totPriPicnic += classPicnic;
        totPriComedorEstandar += classComedorEstandar;
        totPriComedorEspecial += classComedorEspecial;
        totPriPicnicEstandar += classPicnicEstandar;
        totPriPicnicEspecial += classPicnicEspecial;
        primaria.push(r);
      }
      if (r.especiales) totalDietas += r.especiales.length;
      if (Array.isArray(r.especialesAusentes) && r.especialesAusentes.length > 0) {
        totalAusencias += r.especialesAusentes.length;
      } else if (r.ausencias && r.ausencias.trim().length > 0) {
        totalAusencias += r.ausencias.split(",").filter(x => x.trim()).length;
      }
    });

    const sortFn = (a, b) => {
      if (a.curso !== b.curso) return a.curso.localeCompare(b.curso);
      return a.letra.localeCompare(b.letra);
    };

    infantil.sort(sortFn);
    primaria.sort(sortFn);

    const totComedor = totInfComedor + totPriComedor;
    const totPicnics = totInfPicnic + totPriPicnic;

    const profesoresList = [];
    registros.forEach(r => {
      if (r.profesorNombre && r.profesorNombre.trim()) {
        profesoresList.push({
          nombre: r.profesorNombre.trim(),
          clase: `${r.curso} ${r.letra}`,
          etapa: r.etapa
        });
      }
    });

    const profesoresInfantil = profesoresList.filter(p => p.etapa === "Infantil");
    const profesoresPrimaria = profesoresList.filter(p => p.etapa === "Primaria");

    // Totales de cada curso y sus grupos individuales en Infantil
    const letrasList = [...(appSettings?.letras || ["A", "B", "C"])];
    const cursosInfOrder = [...(appSettings?.cursosInfantil || ["1º", "2º", "3º"])];
    const cursosInfMap = {};
    const gruposInfMap = {};
    cursosInfOrder.forEach(c => { 
      cursosInfMap[c] = 0; 
      letrasList.forEach(l => {
        gruposInfMap[`${c} ${l}`] = 0;
      });
    });
    infantil.forEach(r => {
      const f = Number(r.fijos) || 0;
      const tk = Number(r.tickets) || 0;
      const t = f + tk;
      if (cursosInfMap[r.curso] === undefined) {
        cursosInfMap[r.curso] = 0;
        cursosInfOrder.push(r.curso);
      }
      cursosInfMap[r.curso] += t;
      const grupoKey = `${r.curso} ${r.letra}`;
      gruposInfMap[grupoKey] = (gruposInfMap[grupoKey] || 0) + t;
    });
    const totalesCursosInfantil = cursosInfOrder.map(c => {
      const grupos = letrasList.map(l => ({
        letra: l,
        clase: `${c} ${l}`,
        total: gruposInfMap[`${c} ${l}`] || 0
      }));
      return {
        curso: c,
        total: cursosInfMap[c] || 0,
        grupos
      };
    });

    // Totales de cada curso y sus grupos individuales en Primaria
    const cursosPriOrder = [...(appSettings?.cursosPrimaria || ["1º", "2º", "3º", "4º", "5º", "6º"])];
    const cursosPriMap = {};
    const gruposPriMap = {};
    const catequesisPriMap = {};
    const totCatequesisPorCurso = {};
    cursosPriOrder.forEach(c => { 
      cursosPriMap[c] = 0; 
      totCatequesisPorCurso[c] = 0;
      letrasList.forEach(l => {
        gruposPriMap[`${c} ${l}`] = 0;
        catequesisPriMap[`${c} ${l}`] = 0;
      });
    });
    primaria.forEach(r => {
      const f = Number(r.fijos) || 0;
      const tk = Number(r.tickets) || 0;
      const t = f + tk;
      if (cursosPriMap[r.curso] === undefined) {
        cursosPriMap[r.curso] = 0;
        totCatequesisPorCurso[r.curso] = 0;
        cursosPriOrder.push(r.curso);
      }
      cursosPriMap[r.curso] += t;
      const grupoKey = `${r.curso} ${r.letra}`;
      gruposPriMap[grupoKey] = (gruposPriMap[grupoKey] || 0) + t;

      const cat = Number(r.catequesis) || 0;
      if (cat > 0) {
        totCatequesisPorCurso[r.curso] = (totCatequesisPorCurso[r.curso] || 0) + cat;
        catequesisPriMap[grupoKey] = cat;
      }
    });
    const totalesCursosPrimaria = cursosPriOrder.map(c => {
      const grupos = letrasList.map(l => ({
        letra: l,
        clase: `${c} ${l}`,
        total: gruposPriMap[`${c} ${l}`] || 0,
        catequesis: catequesisPriMap[`${c} ${l}`] || 0
      }));
      return {
        curso: c,
        total: cursosPriMap[c] || 0,
        grupos,
        totCatequesis: totCatequesisPorCurso[c] || 0
      };
    });

    return { 
      totInfComedor,
      totPriComedor,
      totInfPicnic,
      totPriPicnic,
      totInfTickets,
      totPriTickets,
      totComedor,
      totPicnics, 
      totInf: totInfComedor + totInfPicnic,
      totPri: totPriComedor + totPriPicnic,
      total: totComedor + totPicnics, 
      totTickets, 
      infantil, 
      primaria, 
      totalDietas, 
      totalAusencias,
      totInfComedorEstandar,
      totInfComedorEspecial,
      totPriComedorEstandar,
      totPriComedorEspecial,
      totInfPicnicEstandar,
      totInfPicnicEspecial,
      totPriPicnicEstandar,
      totPriPicnicEspecial,
      totComedorEstandar: totInfComedorEstandar + totPriComedorEstandar,
      totComedorEspecial: totInfComedorEspecial + totPriComedorEspecial,
      totPicnicsEstandar: totInfPicnicEstandar + totPriPicnicEstandar,
      totPicnicsEspecial: totInfPicnicEspecial + totPriPicnicEspecial,
      profesoresList,
      profesoresInfantil,
      profesoresPrimaria,
      totalesCursosInfantil,
      totalesCursosPrimaria,
      totCatequesis: Object.values(totCatequesisPorCurso).reduce((a, b) => a + b, 0)
    };
  }, [registros, appSettings]);

  // Resumen del turno de robótica para Martes y Jueves (11 comensales en turno tardío)
  const roboticaSummary = useMemo(() => {
    if (!selectedDate) return null;
    const info = getRoboticaDayInfo(selectedDate);
    if (!info) return null;

    const desglose = info.desglose.map(item => {
      const reg = registros.find(r => r.etapa === item.etapa && r.curso === item.curso && r.letra === item.letra);
      const cantidad = reg && Number(reg.robotica) > 0 ? Number(reg.robotica) : item.cantidad;
      return {
        ...item,
        cantidad,
        registrado: !!reg
      };
    });

    const total = desglose.reduce((acc, curr) => acc + curr.cantidad, 0);
    return {
      isRoboticaDay: true,
      dayName: info.dayName,
      total,
      desglose
    };
  }, [selectedDate, registros]);

  // Resumen de catequesis para Lunes en 4º y Martes en 3º de Primaria
  const catequesisSummary = useMemo(() => {
    if (!selectedDate) return null;
    const d = new Date(selectedDate + "T12:00:00");
    const dow = d.getDay();
    const isMonday = dow === 1;
    const isTuesday = dow === 2;

    const cursosTarget = [];
    if (isMonday) cursosTarget.push("4º");
    if (isTuesday) cursosTarget.push("3º");

    // Incluir cualquier curso de Primaria que tenga catequesis registrada aunque no sea su día típico
    registros.forEach(r => {
      if (r.etapa === "Primaria" && Number(r.catequesis) > 0 && !cursosTarget.includes(r.curso)) {
        cursosTarget.push(r.curso);
      }
    });

    if (cursosTarget.length === 0) return null;

    const letrasList = appSettings?.letras || ["A", "B", "C"];
    const cursosData = cursosTarget.map(curso => {
      const desglose = letrasList.map(letra => {
        const reg = registros.find(r => r.etapa === "Primaria" && r.curso === curso && r.letra === letra);
        const comensales = reg ? (Number(reg.fijos) || 0) + (Number(reg.tickets) || 0) : 0;
        const catequesis = reg ? (Number(reg.catequesis) || 0) : 0;
        return {
          clase: `${curso} ${letra}`,
          letra,
          comensales,
          catequesis,
          registrado: !!reg
        };
      });

      const totalComensales = desglose.reduce((acc, curr) => acc + curr.comensales, 0);
      const totalCatequesis = desglose.reduce((acc, curr) => acc + curr.catequesis, 0);
      const diaTexto = curso === "4º" ? "Lunes" : (curso === "3º" ? "Martes" : "Día especial");

      return {
        curso,
        diaTexto,
        totalComensales,
        totalCatequesis,
        desglose
      };
    });

    const totalComensalesGlobal = cursosData.reduce((acc, c) => acc + c.totalComensales, 0);
    const totalCatequesisGlobal = cursosData.reduce((acc, c) => acc + c.totalCatequesis, 0);

    return {
      dow,
      isMonday,
      isTuesday,
      totalComensales: totalComensalesGlobal,
      totalCatequesis: totalCatequesisGlobal,
      cursosData,
      desglose: cursosData.flatMap(c => c.desglose)
    };
  }, [selectedDate, registros, appSettings]);

  // Recalcular y guardar totales_diarios en caliente (Mejora 3)
  useEffect(() => {
    if (!db || registros.length === 0) return;

    let totInf = 0;
    let totPri = 0;
    let totTickets = 0;
    let totalDietas = 0;
    let totalAusencias = 0;
    const clasesRegistradas = [];

    registros.forEach(r => {
      const fijos = Number(r.fijos) || 0;
      const tickets = Number(r.tickets) || 0;
      const t = fijos + tickets;

      totTickets += tickets;
      if (r.etapa === "Infantil") {
        totInf += t;
      } else {
        totPri += t;
      }

      if (r.especiales) {
        totalDietas += r.especiales.length;
      }
      if (r.ausencias && typeof r.ausencias === "string" && r.ausencias.trim().length > 0) {
        totalAusencias++;
      }

      clasesRegistradas.push(`${r.etapa}_${r.curso}_${r.letra}`);
    });

    const updateDoc = async () => {
      try {
        await setDoc(doc(db, "totales_diarios", selectedDate), {
          fecha: selectedDate,
          totInf,
          totPri,
          total: totInf + totPri,
          totTickets,
          totalDietas,
          totalAusencias,
          clasesRegistradas,
          lastUpdated: Date.now()
        }, { merge: true });
        console.log("Totales diarios consolidados guardados para:", selectedDate);
      } catch (err) {
        console.error("Error al actualizar totales_diarios desde AdminView:", err);
      }
    };

    // Debounce de 1.5 segundos para evitar escrituras masivas
    const timer = setTimeout(updateDoc, 1500);
    return () => clearTimeout(timer);
  }, [registros, selectedDate, db]);

  // Cargar datos de tendencias optimizados desde totales_diarios (Mejora 3)
  useEffect(() => {
    if (activeTab !== "trends") return;
    
    setLoadingHistory(true);
    const fetchHistory = async () => {
      try {
        const q = query(
          collection(db, "totales_diarios"),
          orderBy("fecha", "desc"),
          limit(7)
        );
        const querySnapshot = await getDocs(q);
        const docs = querySnapshot.docs.map(doc => doc.data());
        
        // Ordenar de más antiguo a más nuevo para representarlo correctamente en la gráfica
        const sortedHistory = docs.sort((a, b) => a.fecha.localeCompare(b.fecha));
          
        setHistoryData(sortedHistory);
        setLoadingHistory(false);
      } catch (err) {
        console.error("Error al cargar historial:", err);
        setLoadingHistory(false);
        showToast("Error al compilar el historial de tendencias.", "error");
      }
    };
    
    fetchHistory();
  }, [activeTab, db]);

  // Cargar datos mensuales dinámicamente
  useEffect(() => {
    if (activeTab !== "monthly") return;
    
    setLoadingMonthly(true);
    const fetchMonthly = async () => {
      try {
        const [yearStr, monthStr] = selectedMonth.split("-");
        const year = parseInt(yearStr);
        const month = parseInt(monthStr);
        const startDate = `${selectedMonth}-01`;
        const lastDay = new Date(year, month, 0).getDate();
        const endDate = `${selectedMonth}-${String(lastDay).padStart(2, '0')}`;
        
        const q = query(
          collection(db, "registros_diarios"),
          where("fecha", ">=", startDate),
          where("fecha", "<=", endDate)
        );
        const querySnapshot = await getDocs(q);
        const docs = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setMonthlyRegistros(docs);
        setLoadingMonthly(false);
      } catch (err) {
        console.error("Error al cargar registros mensuales:", err);
        setLoadingMonthly(false);
        showToast("Error al compilar el resumen mensual.", "error");
      }
    };
    
    fetchMonthly();
  }, [activeTab, selectedMonth, db]);

  // Calcular agregaciones de resumen mensual
  const monthlyStats = useMemo(() => {
    const uniqueDates = new Set();
    let totalPlatos = 0;
    let totalTickets = 0;
    let totalFijos = 0;
    
    const classMap = {};
    
    monthlyRegistros.forEach(r => {
      uniqueDates.add(r.fecha);
      const fijos = Number(r.fijos) || 0;
      const tickets = Number(r.tickets) || 0;
      const total = fijos + tickets;
      
      totalPlatos += total;
      totalTickets += tickets;
      totalFijos += fijos;
      
      const classKey = `${r.etapa}_${r.curso}_${r.letra}`;
      if (!classMap[classKey]) {
        classMap[classKey] = {
          etapa: r.etapa,
          curso: r.curso,
          letra: r.letra,
          acumuladoFijos: 0,
          acumuladoTickets: 0,
          totalPlatos: 0,
          diasRegistrados: 0,
        };
      }
      classMap[classKey].acumuladoFijos += fijos;
      classMap[classKey].acumuladoTickets += tickets;
      classMap[classKey].totalPlatos += total;
      classMap[classKey].diasRegistrados += 1;
    });
    
    const classes = Object.values(classMap);
    
    classes.sort((a, b) => {
      if (a.etapa !== b.etapa) {
        return a.etapa.localeCompare(b.etapa);
      }
      if (a.curso !== b.curso) {
        return a.curso.localeCompare(b.curso);
      }
      return a.letra.localeCompare(b.letra);
    });
    
    const diasComedor = uniqueDates.size;
    const promedioDiario = diasComedor > 0 ? (totalPlatos / diasComedor) : 0;
    
    return {
      diasComedor,
      totalPlatos,
      totalTickets,
      totalFijos,
      promedioDiario,
      classes
    };
  }, [monthlyRegistros]);

  const handlePrint = () => {
    window.print();
  };

  // Copiar resumen diario formateado para WhatsApp / Dirección
  const handleCopyWhatsAppSummary = async () => {
    const fechaBonita = new Date(selectedDate + "T12:00:00").toLocaleDateString("es-ES", {
      weekday: "long",
      day: "numeric",
      month: "long"
    });
    const lines = [
      `🍽️ *COMEDOR SAN BUENAVENTURA*`,
      `📅 ${fechaBonita.charAt(0).toUpperCase() + fechaBonita.slice(1)}`,
      `✅ Aulas registradas: ${receptionStatus.totalSent}/${receptionStatus.totalExpected}`,
      ``,
      `📊 *TOTAL COMEDOR: ${stats.total} platos*`,
      `• 🍼 Infantil: *${stats.totInf}* (${stats.totalesCursosInfantil.map(c => `${c.curso}: ${c.total}`).join(" | ")})`,
      `• 🎒 Primaria: *${stats.totPri}* (${stats.totalesCursosPrimaria.map(c => `${c.curso}: ${c.total}`).join(" | ")})`
    ];

    if (stats.totPicnics > 0) {
      lines.push(`• 🎒 Picnics excursión: *${stats.totPicnics}* (${stats.totInfPicnic} Inf / ${stats.totPriPicnic} Pri)`);
    }
    if (stats.totTickets > 0) {
      lines.push(`• 🎫 Tickets sueltos incluidos: *${stats.totTickets}*`);
    }
    if (allergySummary.length > 0) {
      lines.push(``);
      lines.push(`🥗 *DIETAS ESPECIALES (${presentes.length}):*`);
      allergySummary.forEach(item => {
        lines.push(`• ${item.icon} ${item.label}: *${item.total}* (${item.infantil} Inf / ${item.primaria} Pri)`);
      });
    }
    if (dietasBlandas.length > 0) {
      lines.push(``);
      lines.push(`🍲 *DIETAS BLANDAS (${dietasBlandas.length} — ${dietasBlandasInfantil.length} Inf / ${dietasBlandasPrimaria.length} Pri):*`);
      dietasBlandas.forEach(dbS => {
        lines.push(`• ${dbS.nombre} (${dbS.clase} ${dbS.etapa})`);
      });
    }
    if (ausentes.length > 0) {
      lines.push(``);
      lines.push(`🚫 *AUSENTES - NO PREPARAR (${ausentes.length} — ${ausentesInfantil.length} Inf / ${ausentesPrimaria.length} Pri):*`);
      ausentes.forEach(aS => {
        lines.push(`• ${aS.nombre} (${aS.clase} ${aS.etapa}) — ${aS.nota}`);
      });
    }
    if (roboticaSummary) {
      lines.push(``);
      lines.push(`🤖 *ROBÓTICA (turno tardío):* ${roboticaSummary.total} niños (${roboticaSummary.desglose.map(i => `${i.clase}: ${i.cantidad}`).join(", ")})`);
    }
    if (catequesisSummary && catequesisSummary.cursosData.length > 0) {
      lines.push(``);
      catequesisSummary.cursosData.forEach(cData => {
        lines.push(`📖 *CATEQUESIS (${cData.curso} Pri):* ${cData.totalCatequesis} en catequesis (de ${cData.totalComensales} comensales)`);
      });
    }
    if (stats.profesoresList && stats.profesoresList.length > 0) {
      lines.push(``);
      lines.push(`👩‍🏫 *Docentes (${stats.profesoresList.length}, +0 platos):* ${stats.profesoresList.map(p => p.nombre).join(", ")}`);
    }

    const ok = await copyTextToClipboard(lines.join("\n"));
    triggerHaptic(12);
    if (ok) {
      showToast("📋 Resumen copiado listo para pegar en WhatsApp.", "success");
    } else {
      showToast("No se pudo copiar automáticamente al portapapeles.", "error");
    }
  };

  // Copiar listado de aulas pendientes para el grupo de profesores
  const handleCopyPendingClasses = async () => {
    const lines = [
      `⏰ *Comedor SB — Aulas pendientes de pasar lista (${selectedDate}):*`
    ];
    if (receptionStatus.pendingInfantil.length > 0) {
      lines.push(`🍼 *Infantil (${receptionStatus.pendingInfantil.length}):* ${receptionStatus.pendingInfantil.map(i => i.label).join(", ")}`);
    }
    if (receptionStatus.pendingPrimaria.length > 0) {
      lines.push(`🎒 *Primaria (${receptionStatus.pendingPrimaria.length}):* ${receptionStatus.pendingPrimaria.map(i => i.label).join(", ")}`);
    }
    lines.push(`🙏 ¡Gracias! Paz y Bien.`);
    const ok = await copyTextToClipboard(lines.join("\n"));
    triggerHaptic(12);
    if (ok) {
      showToast("📋 Aulas pendientes copiadas para WhatsApp.", "success");
    } else {
      showToast("No se pudo copiar al portapapeles.", "error");
    }
  };

  // Exportar datos de asistencia a formato CSV
  const handleExportCSV = () => {
    if (registros.length === 0) {
      showToast("No hay registros disponibles para exportar hoy.", "warning");
      return;
    }

    const activities = appSettings.actividades || [];

    let csvContent = "data:text/csv;charset=utf-8,\uFEFF";
    const actHeaders = activities.map(act => act.nombre).join(",");
    csvContent += "Fecha,Etapa,Curso,Letra,Fijos,Tickets,Total,Profesor" + (actHeaders ? "," + actHeaders : "") + ",Ausencias Alergicos,Dietas Especiales\n";

    registros.forEach(r => {
      const especialesStr = r.especiales?.map(e => `${e.nombre} [${e.option || (r.esExcursion ? 'Picnic' : 'Comedor')}] (${e.dietaBlanda ? 'Blanda. ' : ''}${e.nota})`).join(" | ") || "";
      const row = [
        r.fecha,
        r.etapa,
        r.curso,
        r.letra,
        r.fijos,
        r.tickets,
        r.total,
        r.profesorNombre || ""
      ];
      activities.forEach(act => {
        row.push(r[act.id] || 0);
      });
      row.push(`"${(r.ausencias || "").replace(/"/g, '""')}"`);
      row.push(`"${especialesStr.replace(/"/g, '""')}"`);
      
      csvContent += row.join(",") + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `comedor_resumen_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Archivo CSV descargado correctamente.", "success");
  };

  // Exportar reporte mensual agrupado día por día
  const handleExportMonthlyCSV = () => {
    if (monthlyRegistros.length === 0) {
      showToast("No hay registros mensuales disponibles para exportar.", "warning");
      return;
    }

    const activities = appSettings.actividades || [];

    const dailyGroup = {};
    monthlyRegistros.forEach(r => {
      if (!dailyGroup[r.fecha]) {
        dailyGroup[r.fecha] = {
          fecha: r.fecha,
          fijosInfantil: 0,
          ticketsInfantil: 0,
          totalInfantil: 0,
          fijosPrimaria: 0,
          ticketsPrimaria: 0,
          totalPrimaria: 0,
          ticketsTotal: 0,
          platosTotal: 0
        };
        activities.forEach(act => {
          dailyGroup[r.fecha][act.id] = 0;
        });
      }
      const f = Number(r.fijos) || 0;
      const t = Number(r.tickets) || 0;
      const tot = f + t;

      if (r.etapa === "Infantil") {
        dailyGroup[r.fecha].fijosInfantil += f;
        dailyGroup[r.fecha].ticketsInfantil += t;
        dailyGroup[r.fecha].totalInfantil += tot;
      } else {
        dailyGroup[r.fecha].fijosPrimaria += f;
        dailyGroup[r.fecha].ticketsPrimaria += t;
        dailyGroup[r.fecha].totalPrimaria += tot;
      }
      dailyGroup[r.fecha].ticketsTotal += t;
      dailyGroup[r.fecha].platosTotal += tot;
      
      activities.forEach(act => {
        dailyGroup[r.fecha][act.id] += Number(r[act.id]) || 0;
      });
    });

    const sortedDays = Object.values(dailyGroup).sort((a, b) => a.fecha.localeCompare(b.fecha));

    let csvContent = "data:text/csv;charset=utf-8,\uFEFF";
    const actHeaders = activities.map(act => act.nombre).join(",");
    csvContent += "Fecha,Fijos Infantil,Tickets Infantil,Total Infantil,Fijos Primaria,Tickets Primaria,Total Primaria,Total Tickets,Total Platos" + (actHeaders ? "," + actHeaders : "") + "\n";

    sortedDays.forEach(d => {
      const row = [
        d.fecha,
        d.fijosInfantil,
        d.ticketsInfantil,
        d.totalInfantil,
        d.fijosPrimaria,
        d.ticketsPrimaria,
        d.totalPrimaria,
        d.ticketsTotal,
        d.platosTotal
      ];
      activities.forEach(act => {
        row.push(d[act.id]);
      });
      csvContent += row.join(",") + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `comedor_resumen_mensual_${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Reporte mensual en CSV descargado correctamente.", "success");
  };

  const renderRow = (r) => (
    <div key={r.id} className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors break-inside-avoid">
       <div className="flex justify-between font-bold text-slate-800 dark:text-slate-100 mb-2">
         <span className="text-sm">{r.curso} {r.letra}</span>
         <span className="text-xl font-extrabold text-blue-600 dark:text-blue-400">{(r.fijos||0)+(r.tickets||0)}</span>
       </div>
       
       <div className="text-[10.5px] text-slate-500 font-semibold flex flex-wrap gap-1.5 print:text-black">
          {(() => {
            const f = Number(r.fijos) || 0;
            const tk = Number(r.tickets) || 0;
            const totalSt = f + tk;
            
            const specialsCount = r.especiales ? r.especiales.length : 0;

            let cComedor = 0;
            let cPicnic = 0;
            if (r.esExcursion) {
              cPicnic = totalSt;
              cComedor = 0;
            } else {
              cComedor = totalSt;
              cPicnic = 0;
            }

            return (
              <>
                {r.esExcursion && (
                  <span className="bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-md border border-purple-200/40 dark:border-purple-900/40 print:bg-transparent print:text-black print:border-slate-300 flex items-center gap-1 font-bold">
                    🎒 Excursión ({f} F, {tk} T)
                  </span>
                )}
                {cComedor > 0 && (
                  <>
                    <span className="bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-md border border-blue-200/40 dark:border-blue-900/40 print:bg-transparent print:text-black print:border-slate-300">
                      🍽️ Menú Estándar: {Math.max(0, cComedor - specialsCount)}
                    </span>
                    {specialsCount > 0 && (
                      <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-md border border-emerald-200/40 dark:border-emerald-900/40 print:bg-transparent print:text-black print:border-slate-300">
                        🥗 Menú Especial: {specialsCount}
                      </span>
                    )}
                  </>
                )}
                {cPicnic > 0 && (
                  <>
                    <span className="bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-md border border-purple-200/40 dark:border-purple-900/40 print:bg-transparent print:text-black print:border-slate-300">
                      🎒 Picnic Estándar: {Math.max(0, cPicnic - specialsCount)}
                    </span>
                    {specialsCount > 0 && (
                      <span className="bg-fuchsia-50 dark:bg-fuchsia-950/40 text-fuchsia-700 dark:text-fuchsia-300 px-2 py-0.5 rounded-md border border-fuchsia-200/40 dark:border-fuchsia-900/40 print:bg-transparent print:text-black print:border-slate-300">
                        🎒 Picnic Especial: {specialsCount}
                      </span>
                    )}
                  </>
                )}
                {tk > 0 && !r.esExcursion && (
                  <span className="bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md border border-amber-200/40 dark:border-amber-900/40 print:bg-transparent print:text-black print:border-slate-300">
                    🎫 Tickets: {tk}
                  </span>
                )}
              </>
            );
          })()}
           {(appSettings.actividades || []).map(act => {
             if (act.id === "robotica") {
               const d = new Date(selectedDate + "T12:00:00");
               const dow = d.getDay();
               const key = `${r.curso}_${r.letra}`;
               const isRobClass = (dow === 2 || dow === 4) && ROBOTICA_CONFIG.mapa[key];
               const robQty = Number(r.robotica) > 0 ? Number(r.robotica) : (isRobClass ? ROBOTICA_CONFIG.mapa[key] : 0);
               if (robQty <= 0) return null;
               return (
                 <span key={act.id} className="bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300 px-2 py-0.5 rounded-md border border-cyan-200/50 dark:border-cyan-800/50 flex gap-1 items-center font-bold print:bg-transparent print:text-black">
                   <Bot className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400"/> {robQty} Robótica (turno tardío)
                 </span>
               );
             }
             if (act.id === "catequesis") {
               const val = Number(r.catequesis) || 0;
               if (val <= 0) return null;
               return (
                 <span key={act.id} className="bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded-md border border-amber-200/50 dark:border-amber-800/50 flex gap-1 items-center font-bold print:bg-transparent print:text-black">
                   <BookOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400"/> {val} Catequesis
                 </span>
               );
             }
             const val = Number(r[act.id]) || 0;
             if (val <= 0) return null;
             const IconComponent = LucideReact[act.icon] || BookOpen;
             return (
               <span key={act.id} className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-md border border-emerald-200/40 dark:border-emerald-900/40 flex gap-1 items-center print:bg-transparent print:text-black">
                 <IconComponent className="w-3.5 h-3.5"/> {val} {act.nombre}
               </span>
             );
           })}
       </div>
       
       {r.profesorNombre && (
          <div className="mt-2.5 text-xs text-blue-800 dark:text-blue-300 font-bold bg-blue-50/50 dark:bg-blue-950/20 p-2.5 rounded-xl border border-blue-100/50 dark:border-blue-950 flex gap-2 items-center print:bg-white print:border-black">
             <UserCheck className="w-4 h-4 shrink-0" />
             <span>Profesor/a: {r.profesorNombre}</span>
          </div>
       )}

       {r.ausencias && (
          <div className="mt-2.5 text-xs text-red-700 dark:text-red-300 font-bold bg-red-50/50 dark:bg-red-950/20 p-2.5 rounded-xl border border-red-100/50 dark:border-red-950 flex gap-2 items-start print:bg-white print:border-black print:text-black">
             <UserX className="w-4 h-4 shrink-0 text-red-500" />
             <span>Ausentes: {r.ausencias}</span>
          </div>
       )}

       {r.especiales?.length > 0 && (
          <div className="mt-2.5 pl-3 border-l-4 border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/5 rounded-r-xl py-2 text-xs space-y-1.5 print:bg-white print:border-black">
            {r.especiales.map((e,i) => (
              <div key={i} className="text-slate-700 dark:text-slate-300">
                <strong className="text-emerald-800 dark:text-emerald-400">{e.nombre}</strong>: {e.dietaBlanda ? <span className="bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 px-1 py-0.2 rounded font-bold text-[9px] mr-1 uppercase">Blanda</span> : ""}{e.nota}
              </div>
            ))}
          </div>
       )}
    </div>
  );

  const rosterSpecialsList = useMemo(() => {
    const dietasBlandas = [];
    const presentes = [];
    const ausentes = [];
    const observaciones = [];

    // 1. Obtener todas las observaciones/incidencias de los registros diarios
    registros.forEach(r => {
      const hasStructuredAbsences = Array.isArray(r.especialesAusentes) && r.especialesAusentes.length > 0;
      if (r.observaciones && r.observaciones.trim()) {
        observaciones.push({
          clase: `${r.curso} ${r.letra}`,
          etapa: r.etapa,
          profesor: r.profesorNombre || "Profesor/a",
          texto: r.observaciones.trim()
        });
      } else if (!hasStructuredAbsences && r.ausencias && r.ausencias.trim() && !r.ausencias.startsWith("Faltan alumnos estables:") && !r.ausencias.includes(",") && !r.ausencias.includes("(")) {
        observaciones.push({
          clase: `${r.curso} ${r.letra}`,
          etapa: r.etapa,
          profesor: r.profesorNombre || "Profesor/a",
          texto: r.ausencias.trim()
        });
      }
    });

    // 2. Procesar alumnos especiales de las clases enviadas (garantizando que NUNCA se pierda ningún registro)
    registros.forEach(r => {
      const classRoster = roster.filter(s => s.etapa === r.etapa && s.curso === r.curso && s.letra === r.letra);
      const rosterById = {};
      classRoster.forEach(s => { rosterById[s.id] = s; });

      const especialesHoy = r.especiales || [];
      const seenPresentRosterIds = new Set();

      // A) Incluir TODOS los especiales enviados en el parte de hoy (estables del roster o temporales/blandas)
      especialesHoy.forEach(e => {
        const rosterMatch = e.rosterId ? rosterById[e.rosterId] : null;
        if (e.rosterId) seenPresentRosterIds.add(e.rosterId);

        const isBlanda = Boolean(e.dietaBlanda || (rosterMatch && rosterMatch.dietaBlanda));
        const notaFinal = (e.nota && e.nota.trim())
          ? e.nota.trim()
          : (rosterMatch?.nota || rosterMatch?.alergias?.join(", ") || (isBlanda ? "Dieta Blanda" : "Dieta Especial"));

        presentes.push({
          id: e.rosterId || e.id || `${r.id}_${e.nombre}`,
          nombre: e.nombre || rosterMatch?.nombre || "Alumno/a",
          nota: notaFinal,
          clase: `${r.curso} ${r.letra}`,
          etapa: r.etapa,
          dietaBlanda: isBlanda,
          telefono: rosterMatch?.telefono || e.telefono || "",
          medicacion: rosterMatch?.medicacion || e.medicacion || "",
          indicaciones: rosterMatch?.indicaciones || e.indicaciones || "",
          option: e.option || (r.esExcursion ? "picnic" : "comedor"),
          esManual: !e.rosterId
        });
      });

      // B) Alumnos estables ("fijo") del roster que faltan hoy + respaldo desde r.especialesAusentes
      const absentNamesSeen = new Set();
      classRoster.forEach(s => {
        if (!seenPresentRosterIds.has(s.id) && s.tipoHabitual === "fijo") {
          const normName = (s.nombre || "").trim().toLowerCase();
          absentNamesSeen.add(normName);
          ausentes.push({
            id: s.id,
            nombre: s.nombre,
            nota: s.nota || s.alergias?.join(", ") || "Dieta Especial",
            clase: `${r.curso} ${r.letra}`,
            etapa: r.etapa,
            dietaBlanda: Boolean(s.dietaBlanda),
            telefono: s.telefono || "",
            medicacion: s.medicacion || "",
            indicaciones: s.indicaciones || ""
          });
        }
      });

      // Respaldo: si el parte guardó especialesAusentes y el roster aún no cargó o cambió
      if (Array.isArray(r.especialesAusentes)) {
        r.especialesAusentes.forEach((a, idx) => {
          const rawName = (a.nombre || "").trim();
          if (!rawName) return;
          // Extraer nombre limpio y nota entre paréntesis si venía como "Nombre (Alergia)"
          const matchParen = rawName.match(/^([^(]+)\((.+)\)$/);
          const cleanName = matchParen ? matchParen[1].trim() : rawName;
          const cleanNota = matchParen ? matchParen[2].trim() : (a.nota && a.nota !== "Ausente" ? a.nota : "Dieta Especial");
          const normName = cleanName.toLowerCase();
          if (!absentNamesSeen.has(normName)) {
            absentNamesSeen.add(normName);
            ausentes.push({
              id: `aus_${r.id}_${idx}`,
              nombre: cleanName,
              nota: cleanNota,
              clase: `${r.curso} ${r.letra}`,
              etapa: r.etapa,
              dietaBlanda: false,
              telefono: "",
              medicacion: "",
              indicaciones: ""
            });
          }
        });
      }
    });

    // 3. Compilar lista de dietas blandas (tanto estables presentes como ocasionales manuales)
    presentes.forEach(p => {
      if (p.dietaBlanda || (p.nota || "").toLowerCase().includes("blanda")) {
        dietasBlandas.push({
          nombre: p.nombre,
          clase: p.clase,
          etapa: p.etapa,
          nota: p.nota || "Dieta Blanda",
          option: p.option,
          esManual: p.esManual
        });
      }
    });

    return {
      dietasBlandas,
      presentes,
      ausentes,
      observaciones
    };
  }, [registros, roster]);

  const { dietasBlandas, presentes, ausentes } = rosterSpecialsList;
  const dietasBlandasInfantil = useMemo(() => dietasBlandas.filter(s => s.etapa === "Infantil"), [dietasBlandas]);
  const dietasBlandasPrimaria = useMemo(() => dietasBlandas.filter(s => s.etapa === "Primaria"), [dietasBlandas]);
  const presentesInfantil = useMemo(() => presentes.filter(s => s.etapa === "Infantil"), [presentes]);
  const presentesPrimaria = useMemo(() => presentes.filter(s => s.etapa === "Primaria"), [presentes]);
  const ausentesInfantil = useMemo(() => ausentes.filter(s => s.etapa === "Infantil"), [ausentes]);
  const ausentesPrimaria = useMemo(() => ausentes.filter(s => s.etapa === "Primaria"), [ausentes]);

  // Consolidación de Dietas Especiales por Categoría para Cocina
  const consolidatedDietGroups = useMemo(() => {
    const groups = {};
    const normalizeDietCategory = (nota, dietaBlanda) => {
      if (dietaBlanda) return "Dieta Blanda";
      const n = (nota || "").toLowerCase();
      if (n.includes("gluten") || n.includes("celiac")) return "Celiaquía (Sin Gluten)";
      if (n.includes("huevo")) return "Alergia al Huevo";
      if (n.includes("lactosa") || n.includes("leche") || n.includes("plv") || n.includes("aplv")) return "Intolerancia / Alergia Lactosa";
      if (n.includes("fruto") || n.includes("nuez") || n.includes("cacahuete") || n.includes("almendra") || n.includes("pistacho") || n.includes("anacardo")) return "Frutos Secos / Cacahuete";
      if (n.includes("legumbre") || n.includes("lenteja") || n.includes("guisante") || n.includes("alubia")) return "Legumbres";
      if (n.includes("marisco") || n.includes("pescado") || n.includes("mejillón")) return "Pescado / Marisco";
      if (n.includes("cerdo")) return "Sin Cerdo (Religiosa / Cultural)";
      if (n.includes("melocotón") || n.includes("plátano") || n.includes("naranja") || n.includes("kiwi") || n.includes("fruta")) return "Frutas / Verduras";
      return "Otras Dietas Especiales";
    };

    presentes.forEach(p => {
      const cat = normalizeDietCategory(p.nota, p.dietaBlanda);
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(p);
    });

    return groups;
  }, [presentes]);

  // Resumen consolidado de alérgicos y dietas especiales diferenciados exclusivamente por etapa
  const allergySummary = useMemo(() => {
    const allergenCategories = [
      {
        key: "gluten",
        label: "Gluten / Celiaquía",
        icon: "🌾",
        test: (nota, isBlanda) => !isBlanda && (nota.includes("gluten") || nota.includes("celiac"))
      },
      {
        key: "lactosa",
        label: "Lactosa / Leche (PLV)",
        icon: "🥛",
        test: (nota, isBlanda) => !isBlanda && (nota.includes("lactosa") || nota.includes("leche") || nota.includes("plv") || nota.includes("aplv"))
      },
      {
        key: "huevo",
        label: "Huevo",
        icon: "🥚",
        test: (nota, isBlanda) => !isBlanda && nota.includes("huevo")
      },
      {
        key: "frutosSecos",
        label: "Frutos Secos / Cacahuete",
        icon: "🥜",
        test: (nota, isBlanda) => !isBlanda && (nota.includes("fruto") || nota.includes("nuez") || nota.includes("cacahuete") || nota.includes("almendra") || nota.includes("pistacho") || nota.includes("anacardo") || nota.includes("avellana"))
      },
      {
        key: "pescadoMarisco",
        label: "Pescado / Marisco",
        icon: "🐟",
        test: (nota, isBlanda) => !isBlanda && (nota.includes("marisco") || nota.includes("pescado") || nota.includes("mejillón") || nota.includes("camarón") || nota.includes("gamba"))
      },
      {
        key: "legumbres",
        label: "Legumbres",
        icon: "🫘",
        test: (nota, isBlanda) => !isBlanda && (nota.includes("legumbre") || nota.includes("lenteja") || nota.includes("guisante") || nota.includes("alubia") || nota.includes("garbanzo") || nota.includes("soja"))
      },
      {
        key: "frutas",
        label: "Frutas / Verduras",
        icon: "🍎",
        test: (nota, isBlanda) => !isBlanda && (nota.includes("melocotón") || nota.includes("plátano") || nota.includes("naranja") || nota.includes("kiwi") || nota.includes("fruta") || nota.includes("manzana") || nota.includes("fresa") || nota.includes("tomate"))
      },
      {
        key: "sinCerdo",
        label: "Sin Cerdo (Religiosa/Cultural)",
        icon: "🚫",
        test: (nota, isBlanda) => !isBlanda && nota.includes("cerdo")
      },
      {
        key: "dietaBlanda",
        label: "Dieta Blanda",
        icon: "🍲",
        test: (nota, isBlanda) => Boolean(isBlanda) || nota.includes("blanda")
      },
    ];

    const mapped = allergenCategories.map(cat => {
      const students = presentes.filter(p => cat.test((p.nota || "").toLowerCase(), p.dietaBlanda));
      const infantil = students.filter(s => s.etapa === "Infantil").length;
      const primaria = students.filter(s => s.etapa === "Primaria").length;
      return {
        ...cat,
        total: students.length,
        infantil,
        primaria,
        students
      };
    });

    const otherStudents = presentes.filter(p => {
      const n = (p.nota || "").toLowerCase();
      return !allergenCategories.some(cat => cat.test(n, p.dietaBlanda));
    });

    if (otherStudents.length > 0) {
      mapped.push({
        key: "otras",
        label: "Otras Dietas Especiales",
        icon: "🥗",
        total: otherStudents.length,
        infantil: otherStudents.filter(s => s.etapa === "Infantil").length,
        primaria: otherStudents.filter(s => s.etapa === "Primaria").length,
        students: otherStudents
      });
    }

    return mapped.filter(item => item.total > 0);
  }, [presentes]);

  // Listas filtradas por etapa (Todas | Infantil | Primaria) para la Ficha de Cocina
  const filteredPresentes = useMemo(() => {
    if (dietStageFilter === "all") return presentes;
    return presentes.filter(p => p.etapa === dietStageFilter);
  }, [presentes, dietStageFilter]);

  const filteredDietasBlandas = useMemo(() => {
    if (dietStageFilter === "all") return dietasBlandas;
    return dietasBlandas.filter(s => s.etapa === dietStageFilter);
  }, [dietasBlandas, dietStageFilter]);

  const filteredAusentes = useMemo(() => {
    if (dietStageFilter === "all") return ausentes;
    return ausentes.filter(s => s.etapa === dietStageFilter);
  }, [ausentes, dietStageFilter]);

  const filteredAllergySummary = useMemo(() => {
    if (dietStageFilter === "all") return allergySummary;
    return allergySummary
      .map(item => {
        const count = dietStageFilter === "Infantil" ? item.infantil : item.primaria;
        return { ...item, displayTotal: count };
      })
      .filter(item => item.displayTotal > 0);
  }, [allergySummary, dietStageFilter]);

  const filteredConsolidatedDietGroups = useMemo(() => {
    if (dietStageFilter === "all") return consolidatedDietGroups;
    const out = {};
    Object.entries(consolidatedDietGroups).forEach(([dietName, pupils]) => {
      const f = pupils.filter(p => p.etapa === dietStageFilter);
      if (f.length > 0) out[dietName] = f;
    });
    return out;
  }, [consolidatedDietGroups, dietStageFilter]);

  return (
    <div className="space-y-4 animate-fade-in print:space-y-6">
      
      {/* Resumen exclusivo para Impresión en PDF */}
      <div className="print-header">
        {activeTab === "monthly" ? (
          <>
            <h1>RESUMEN MENSUAL DE COMENSALES</h1>
            <p>Mes del informe: {selectedMonth ? new Date(selectedMonth + "-02").toLocaleDateString("es-ES", { year: 'numeric', month: 'long' }) : ""}</p>
            
            <table className="print-table mt-6">
              <thead>
                <tr>
                  <th>DÍAS REGISTRADOS</th>
                  <th>FIJOS ACUMULADOS</th>
                  <th>TICKETS ACUMULADOS</th>
                  <th>TOTAL PLATOS</th>
                  <th>PROMEDIO DIARIO</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ fontWeight: 'bold' }}>
                  <td>{monthlyStats.diasComedor}</td>
                  <td>{monthlyStats.totalFijos}</td>
                  <td>{monthlyStats.totalTickets}</td>
                  <td>{monthlyStats.totalPlatos} Platos</td>
                  <td>{monthlyStats.promedioDiario.toFixed(2)} / día</td>
                </tr>
              </tbody>
            </table>
            
            <h3 style={{ fontSize: '13pt', fontWeight: 'bold', marginTop: '20px', textAlign: 'left', borderBottom: '1px solid black', paddingBottom: '4px' }}>DESGLOSE ACUMULADO POR GRUPO</h3>
            <table className="print-table mt-3">
              <thead>
                <tr>
                  <th>Grupo</th>
                  <th>Etapa</th>
                  <th>Días Activo</th>
                  <th>Fijos Acum.</th>
                  <th>Tickets Acum.</th>
                  <th>Total Platos</th>
                  <th>Promedio</th>
                </tr>
              </thead>
              <tbody>
                {monthlyStats.classes.map((c, i) => (
                  <tr key={i}>
                    <td>{c.curso} {c.letra}</td>
                    <td>{c.etapa}</td>
                    <td>{c.diasRegistrados}</td>
                    <td>{c.acumuladoFijos}</td>
                    <td>{c.acumuladoTickets}</td>
                    <td>{c.totalPlatos}</td>
                    <td>{(c.totalPlatos / (c.diasRegistrados || 1)).toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <>
            <h1>RESUMEN DIARIO DE COMENSALES</h1>
            <p>Fecha del informe: {new Date(selectedDate).toLocaleDateString("es-ES", { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
            
            <table className="print-table mt-6">
              <thead>
                <tr>
                  <th>ETAPA</th>
                  <th>MENÚ ESTÁNDAR</th>
                  <th>MENÚ ESPECIAL</th>
                  <th>PICNIC ESTÁNDAR</th>
                  <th>PICNIC ESPECIAL</th>
                  <th>TICKETS INCLUIDOS</th>
                  <th>TOTAL ASISTENCIAS</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ fontWeight: 'bold' }}>INFANTIL</td>
                  <td>{stats.totInfComedorEstandar}</td>
                  <td>{stats.totInfComedorEspecial}</td>
                  <td>{stats.totInfPicnicEstandar}</td>
                  <td>{stats.totInfPicnicEspecial}</td>
                  <td>{stats.totInfTickets}</td>
                  <td style={{ fontWeight: 'bold' }}>{stats.totInf}</td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 'bold' }}>PRIMARIA</td>
                  <td>{stats.totPriComedorEstandar}</td>
                  <td>{stats.totPriComedorEspecial}</td>
                  <td>{stats.totPriPicnicEstandar}</td>
                  <td>{stats.totPriPicnicEspecial}</td>
                  <td>{stats.totPriTickets}</td>
                  <td style={{ fontWeight: 'bold' }}>{stats.totPri}</td>
                </tr>
                <tr style={{ fontWeight: 'bold', backgroundColor: '#f1f5f9' }}>
                  <td>TOTAL ACUMULADO</td>
                  <td>{stats.totComedorEstandar}</td>
                  <td>{stats.totComedorEspecial}</td>
                  <td>{stats.totPicnicsEstandar}</td>
                  <td>{stats.totPicnicsEspecial}</td>
                  <td>{stats.totTickets}</td>
                  <td style={{ fontSize: '14pt', border: '2px solid black' }}>{stats.total} Platos</td>
                </tr>
              </tbody>
            </table>

            {roboticaSummary && (
              <div style={{ marginTop: '14px', padding: '10px 14px', border: '2px solid #0891b2', borderRadius: '8px', backgroundColor: '#ecfeff', color: '#0e7490', textAlign: 'left' }}>
                <strong style={{ fontSize: '11pt', display: 'block', marginBottom: '4px' }}>
                  🤖 TURNO DE ROBÓTICA ({roboticaSummary.dayName.toUpperCase()}S — COMEN MÁS TARDE): {roboticaSummary.total} NIÑOS EN TOTAL
                </strong>
                <span style={{ fontSize: '10pt', display: 'block', marginBottom: '4px' }}>
                  Desglose por aula: {roboticaSummary.desglose.map(i => `${i.clase}: ${i.cantidad} niños`).join(" • ")}
                </span>
                <span style={{ fontSize: '9pt', fontStyle: 'italic', color: '#334155' }}>
                  * Nota para cocina: Estos {roboticaSummary.total} alumnos acuden a robótica antes de comer y acceden al comedor en el turno tardío. Sus tutores ya los han contado dentro del total de platos de cada día.
                </span>
              </div>
            )}

            {catequesisSummary && catequesisSummary.cursosData.map(cData => (
              <div key={cData.curso} style={{ marginTop: '14px', padding: '10px 14px', border: '2px solid #d97706', borderRadius: '8px', backgroundColor: '#fffbeb', color: '#92400e', textAlign: 'left' }}>
                <strong style={{ fontSize: '11pt', display: 'block', marginBottom: '4px' }}>
                  📖 CATEQUESIS ({cData.diaTexto.toUpperCase()} — {cData.curso} DE PRIMARIA): {cData.totalCatequesis} EN CATEQUESIS (TOTAL COMENSALES {cData.curso}: {cData.totalComensales})
                </strong>
                <span style={{ fontSize: '10pt', display: 'block', marginBottom: '4px' }}>
                  Desglose por aula: {cData.desglose.map(i => `${i.clase}: ${i.catequesis} catequesis (${i.comensales} comensales totales)`).join(" • ")}
                </span>
                <span style={{ fontSize: '9pt', fontStyle: 'italic', color: '#78350f' }}>
                  * Nota para comedor/cocina: Alumnos de {cData.curso} que asisten a catequesis los {cData.diaTexto.toLowerCase()}s. Los tutores ya los han incluido en el cómputo total de comensales.
                </span>
              </div>
            ))}
          </>
        )}
      </div>

      {/* Alertas Críticas (Dietas Especiales, Dietas Blandas y Ausentes) - Solo en vista diaria */}
      {activeTab === "daily" && (presentes.length > 0 || dietasBlandas.length > 0 || ausentes.length > 0) && (
        <div className="bg-gradient-to-r from-orange-50 via-amber-50/80 to-red-50/60 dark:from-orange-950/25 dark:via-amber-950/20 dark:to-red-950/20 p-3.5 rounded-2xl border border-orange-200/70 dark:border-orange-900/40 flex flex-wrap gap-2 justify-between items-center print:border-black print:bg-white animate-scale-up">
           <div className="flex flex-wrap gap-2 items-center">
              {presentes.length > 0 && (
                <button
                  type="button"
                  onClick={() => scrollToDietDetail("all")}
                  className="font-extrabold text-orange-900 dark:text-orange-200 bg-white/80 dark:bg-slate-900/70 hover:bg-white px-3 py-1.5 rounded-xl border border-orange-200/80 dark:border-orange-800/60 flex gap-1.5 items-center text-xs shadow-xs active:scale-95 transition-all cursor-pointer"
                >
                  <Salad className="w-4 h-4 text-orange-600 shrink-0"/>
                  <span>{presentes.length} Dietas Especiales</span>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    ({presentesInfantil.length} Inf • {presentesPrimaria.length} Pri)
                  </span>
                </button>
              )}
              {dietasBlandas.length > 0 && (
                <button
                  type="button"
                  onClick={() => scrollToDietDetail(dietasBlandasInfantil.length > 0 && dietasBlandasPrimaria.length === 0 ? "Infantil" : "all")}
                  className="font-extrabold text-emerald-900 dark:text-emerald-200 bg-emerald-50/90 dark:bg-emerald-950/50 hover:bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-300/80 dark:border-emerald-800 flex gap-1.5 items-center text-xs shadow-xs active:scale-95 transition-all cursor-pointer"
                >
                  <span>🍲 {dietasBlandas.length} {dietasBlandas.length === 1 ? "Dieta Blanda" : "Dietas Blandas"}</span>
                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    ({dietasBlandasInfantil.length} Inf • {dietasBlandasPrimaria.length} Pri)
                  </span>
                </button>
              )}
              {ausentes.length > 0 && (
                <button
                  type="button"
                  onClick={() => scrollToDietDetail("all")}
                  className="font-extrabold text-red-900 dark:text-red-200 bg-red-50/90 dark:bg-red-950/50 hover:bg-red-100 px-3 py-1.5 rounded-xl border border-red-200/80 dark:border-red-800 flex gap-1.5 items-center text-xs shadow-xs active:scale-95 transition-all cursor-pointer"
                >
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0"/>
                  <span>{ausentes.length} {ausentes.length === 1 ? "Ausencia Especial" : "Ausencias Especiales"}</span>
                  <span className="text-[10px] font-bold text-red-700 dark:text-red-300">
                    ({ausentesInfantil.length} Inf • {ausentesPrimaria.length} Pri)
                  </span>
                </button>
              )}
           </div>
           <button
             type="button"
             onClick={() => scrollToDietDetail("all")}
             className="text-[11px] font-black text-orange-800 dark:text-orange-300 hover:underline flex items-center gap-1 print:hidden cursor-pointer"
           >
             <span>Ver detalle abajo</span>
             <ChevronDown className="w-3.5 h-3.5" />
           </button>
        </div>
      )}

      {/* Navegador de fecha e historial */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-slate-200/60 dark:border-slate-800 flex flex-col md:flex-row gap-4 justify-between items-center print:hidden">
         <div className="flex gap-2 p-0.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl w-full md:w-auto">
            <button 
              onClick={() => setActiveTab("daily")} 
              className={`flex-1 md:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${activeTab === "daily" ? "bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800"}`}
            >
              Control Diario
            </button>
            <button 
              onClick={() => setActiveTab("monthly")} 
              className={`flex-1 md:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${activeTab === "monthly" ? "bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800"}`}
            >
              Resumen Mensual
            </button>
            <button 
              onClick={() => setActiveTab("trends")} 
              className={`flex-1 md:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${activeTab === "trends" ? "bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800"}`}
            >
              Tendencias e Historial
            </button>
         </div>

         <div className="flex flex-wrap gap-2 items-center w-full md:w-auto justify-end">
            {activeTab === "daily" && (
              <div className="relative flex-1 md:w-64">
                <input 
                  type="text" 
                  placeholder="🔍 Buscar alumno, alergia o clase..." 
                  value={searchQuery} 
                  onChange={e => setSearchQuery(e.target.value)} 
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-3 pr-7 py-1.5 text-xs font-semibold outline-none focus:border-blue-500 transition-all text-slate-800 dark:text-slate-100 placeholder-slate-400"
                />
                {searchQuery && (
                  <button 
                    onClick={() => setSearchQuery("")} 
                    className="absolute right-2.5 top-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold"
                  >
                    ✕
                  </button>
                )}
              </div>
            )}
            {activeTab === "monthly" ? (
              <>
                <Calendar className="text-blue-500 w-4 h-4 shrink-0"/>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Mes:</span>
                <input 
                  type="month" 
                  value={selectedMonth} 
                  onChange={e => setSelectedMonth(e.target.value)} 
                  className="font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 outline-none cursor-pointer text-xs"
                />
              </>
            ) : (
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => {
                    const d = new Date(selectedDate + "T12:00:00");
                    d.setDate(d.getDate() - 1);
                    setSelectedDate(getLocalISODate(d));
                  }}
                  className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition-colors"
                  title="Día anterior"
                  aria-label="Día anterior"
                >
                  <ChevronDown className="w-3.5 h-3.5 rotate-90" />
                </button>
                <Calendar className="text-blue-500 w-3.5 h-3.5 shrink-0 ml-0.5"/>
                <input 
                  type="date" 
                  value={selectedDate} 
                  onChange={e => setSelectedDate(e.target.value)} 
                  aria-label="Seleccionar fecha"
                  className="font-bold text-slate-700 dark:text-slate-200 bg-transparent border-0 outline-none cursor-pointer text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const d = new Date(selectedDate + "T12:00:00");
                    d.setDate(d.getDate() + 1);
                    setSelectedDate(getLocalISODate(d));
                  }}
                  className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition-colors"
                  title="Día siguiente"
                  aria-label="Día siguiente"
                >
                  <ChevronDown className="w-3.5 h-3.5 -rotate-90" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate(getLocalISODate())}
                  className="px-2 py-0.5 bg-blue-100 dark:bg-blue-950/60 hover:bg-blue-200 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 rounded-md text-[10px] font-extrabold uppercase transition-colors"
                >
                  Hoy
                </button>
              </div>
            )}
         </div>
      </div>

      {/* Panel de Resultados de Búsqueda Instantánea */}
      {activeTab === "daily" && searchQuery.trim().length > 0 && (
         <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border-2 border-blue-500 shadow-md animate-fade-in print:hidden">
           <div className="flex justify-between items-center mb-3">
             <h4 className="font-bold text-slate-800 dark:text-slate-100 text-xs flex gap-2 items-center uppercase tracking-wider">
               🔍 Resultados de Búsqueda para: <span className="text-blue-600 dark:text-blue-400">"{searchQuery}"</span>
             </h4>
             <span className="text-[10px] bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 px-2 py-0.5 rounded-full font-extrabold">
               {searchResults.length} coincidencias
             </span>
           </div>
           
           {searchResults.length === 0 ? (
             <div className="text-xs text-slate-400 dark:text-slate-500 italic py-3 text-center">
               No se encontraron alumnos ni clases que coincidan con la búsqueda.
             </div>
           ) : (
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
               {searchResults.map((res, i) => (
                 <div key={i} className="p-2.5 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200/60 dark:border-slate-700/60 flex flex-col gap-1 text-xs">
                   <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                     <span className="text-blue-700 dark:text-blue-400">{res.nombre || `Aula ${res.clase}`}</span>
                     <span className="text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-1.5 py-0.5 rounded font-extrabold">
                       {res.clase} ({res.etapa})
                     </span>
                   </div>
                   {res.nota && (
                     <span className="text-[10.5px] text-slate-600 dark:text-slate-300 font-semibold italic">
                       {res.nota}
                     </span>
                   )}
                   {res.profesor && (
                     <span className="text-[10px] text-slate-500 dark:text-slate-400">
                       Profesor/a: <strong>{res.profesor}</strong> ({res.total} comensales)
                     </span>
                   )}
                 </div>
               ))}
             </div>
           )}
         </div>
      )}

      {activeTab === "monthly" ? (
        <>
          {/* Tarjetas KPI de resumen mensual */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:hidden">
            <div className="glass-panel p-4 rounded-2xl border-l-4 border-l-pink-500 relative overflow-hidden interactive-card text-left">
              <div className="text-[10px] font-extrabold text-pink-500 tracking-wider uppercase">Días Registrados</div>
              <div className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">
                {loadingMonthly ? <RefreshCw className="w-5 h-5 animate-spin text-pink-500" /> : monthlyStats.diasComedor}
              </div>
              <Calendar className="absolute -right-4 -bottom-4 w-14 h-14 text-pink-500/10 dark:text-pink-400/5 rotate-12" />
            </div>
            
            <div className="glass-panel p-4 rounded-2xl border-l-4 border-l-blue-500 relative overflow-hidden interactive-card text-left">
              <div className="text-[10px] font-extrabold text-blue-500 tracking-wider uppercase">Fijos Acumulados</div>
              <div className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">
                {loadingMonthly ? <RefreshCw className="w-5 h-5 animate-spin text-blue-500" /> : monthlyStats.totalFijos}
              </div>
              <Users className="absolute -right-4 -bottom-4 w-14 h-14 text-blue-500/10 dark:text-blue-400/5 rotate-12" />
            </div>
            
            <div className="glass-panel p-4 rounded-2xl border-l-4 border-l-amber-500 relative overflow-hidden interactive-card text-left">
              <div className="text-[10px] font-extrabold text-amber-500 tracking-wider uppercase">Tickets Acumulados</div>
              <div className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">
                {loadingMonthly ? <RefreshCw className="w-5 h-5 animate-spin text-amber-500" /> : monthlyStats.totalTickets}
              </div>
              <Ticket className="absolute -right-4 -bottom-4 w-14 h-14 text-amber-500/10 dark:text-amber-400/5 rotate-12" />
            </div>
            
            <div className="glass-panel p-4 rounded-2xl border-l-4 border-l-emerald-500 relative overflow-hidden interactive-card text-left">
              <div className="text-[10px] font-extrabold text-emerald-600 tracking-wider uppercase">Total Platos</div>
              <div className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">
                {loadingMonthly ? <RefreshCw className="w-5 h-5 animate-spin text-emerald-500" /> : monthlyStats.totalPlatos}
              </div>
              <UtensilsCrossed className="absolute -right-4 -bottom-4 w-14 h-14 text-emerald-500/10 dark:text-emerald-400/5 rotate-12" />
            </div>
          </div>
          
          {/* Botonera de Acciones Mensuales */}
          <div className="flex flex-col sm:flex-row gap-2 print:hidden">
            <button 
              onClick={handlePrint} 
              disabled={loadingMonthly || monthlyRegistros.length === 0}
              className="flex-1 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white py-3 rounded-xl font-bold shadow-md transition-all flex justify-center items-center gap-2 active:scale-95 text-xs uppercase tracking-wide disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Printer className="w-4 h-4"/> Imprimir Reporte Mensual
            </button>
            <button 
              onClick={handleExportMonthlyCSV} 
              disabled={loadingMonthly || monthlyRegistros.length === 0}
              className="flex-1 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-slate-800 py-3 rounded-xl font-bold shadow-sm transition-all flex justify-center items-center gap-2 active:scale-95 text-xs uppercase tracking-wide disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4"/> Exportar Excel Mensual (CSV)
            </button>
          </div>

          {/* Tabla de Desglose Mensual por Clase */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-200/60 dark:border-slate-800 overflow-hidden print:hidden">
            <div className="bg-slate-50 dark:bg-slate-800 px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm flex gap-2 items-center">
                <FileSpreadsheet className="w-4 h-4 text-blue-500"/> Desglose Acumulado por Aula
              </h3>
              <span className="text-[10px] bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 px-2 py-0.5 rounded-full font-bold">
                {monthlyStats.classes.length} Aulas
              </span>
            </div>

            {loadingMonthly ? (
              <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
                <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
                <span className="text-xs font-semibold">Cargando datos acumulados...</span>
              </div>
            ) : monthlyStats.classes.length === 0 ? (
              <div className="p-12 text-center text-slate-400 dark:text-slate-500 italic text-xs">
                No hay registros guardados para este mes en la base de datos.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/50 dark:bg-slate-800/40 text-slate-500 font-bold border-b border-slate-100 dark:border-slate-800 uppercase tracking-wider text-[10px]">
                      <th className="p-4">Clase / Grupo</th>
                      <th className="p-4">Etapa</th>
                      <th className="p-4 text-center">Días Activo</th>
                      <th className="p-4 text-center">Fijos Acum.</th>
                      <th className="p-4 text-center">Tickets Acum.</th>
                      <th className="p-4 text-center">Platos Totales</th>
                      <th className="p-4 text-center">Promedio Diario</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                    {monthlyStats.classes.map((c, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/30 dark:hover:bg-slate-800/10 transition-colors">
                        <td className="p-4 font-bold text-slate-800 dark:text-slate-200">{c.curso} {c.letra}</td>
                        <td className="p-4">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold ${c.etapa === "Infantil" ? "bg-pink-50 dark:bg-pink-950/20 text-pink-700 dark:text-pink-400" : "bg-blue-50 dark:bg-blue-950/45 text-blue-700 dark:text-blue-400"}`}>
                            {c.etapa}
                          </span>
                        </td>
                        <td className="p-4 text-center text-slate-500">{c.diasRegistrados} días</td>
                        <td className="p-4 text-center font-bold text-slate-700 dark:text-slate-300">{c.acumuladoFijos}</td>
                        <td className="p-4 text-center font-bold text-slate-700 dark:text-slate-300">{c.acumuladoTickets}</td>
                        <td className="p-4 text-center font-black text-blue-600 dark:text-blue-400 text-sm">{c.totalPlatos}</td>
                        <td className="p-4 text-center text-slate-700 dark:text-slate-300">
                          <span className="font-extrabold text-slate-800 dark:text-slate-200">
                            {(c.totalPlatos / (c.diasRegistrados || 1)).toFixed(1)}
                          </span>
                          <span className="text-[10px] text-slate-400 font-normal"> / día</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : activeTab === "daily" ? (
        <>
          {dataError && (
            <div className="bg-red-50 dark:bg-red-950/40 border-2 border-red-500/50 rounded-2xl p-5 text-center space-y-3 animate-shake">
              <div className="flex items-center justify-center gap-2 text-red-700 dark:text-red-300 font-bold text-sm">
                <AlertCircle className="w-5 h-5 text-red-600" />
                <span>{dataError}</span>
              </div>
              <p className="text-xs text-red-600 dark:text-red-400">No se pudieron recuperar los registros del día {selectedDate}.</p>
              {onRetry && (
                <button 
                  type="button" 
                  onClick={onRetry} 
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs uppercase tracking-wider transition-all shadow-md active:scale-95"
                >
                  Reintentar Carga
                </button>
              )}
            </div>
          )}

          {loading && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-10 text-center shadow-sm flex flex-col items-center justify-center gap-3 animate-fade-in">
              <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
              <span className="font-bold text-slate-700 dark:text-slate-200 text-sm">Cargando datos del día {selectedDate}...</span>
            </div>
          )}

          {/* Barra de Modo de Vista y Acciones Rápidas */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-sm print:hidden animate-fade-in">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300">Modo de Vista:</span>
              <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    setKitchenMode("simple");
                    setShowClasses(false);
                    setShowDietDetail(true);
                    setShowObservations(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    kitchenMode === "simple"
                      ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                  <span>Totales Sencillos</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setKitchenMode("detailed");
                    setShowClasses(true);
                    setShowDietDetail(true);
                    setShowObservations(true);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    kitchenMode === "detailed"
                      ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-blue-500" />
                  <span>Vista Completa</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => {
                  if (onOpenMenu) {
                    onOpenMenu();
                  } else {
                    window.open(appSettings?.menuUrl || "https://drive.google.com/file/d/1VJPKG-rAouCZ-VM1wiFigqdDh3iJ3S61/view?usp=drive_link", "_blank", "noopener,noreferrer");
                  }
                }}
                className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md shadow-emerald-950/20 active:scale-95 border border-emerald-400/30 cursor-pointer"
                title="Ver Menú del Mes"
              >
                <UtensilsCrossed className="w-3.5 h-3.5 text-emerald-100" />
                <span>🍽️ Menú</span>
              </button>
              <button
                type="button"
                onClick={handleCopyWhatsAppSummary}
                className="px-3 py-2 bg-green-50 dark:bg-green-950/40 hover:bg-green-100 dark:hover:bg-green-900/50 text-green-800 dark:text-green-300 border border-green-200 dark:border-green-800 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 shadow-xs active:scale-95"
                title="Copiar resumen diario listo para pegar en WhatsApp"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10);
                  setKioskMode(!kioskMode);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 shadow-xs active:scale-95 border ${
                  kioskMode
                    ? "bg-blue-600 text-white border-blue-500 shadow-blue-500/25"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                }`}
                title="Modo Pantalla de Cocina: amplía totales y evita que la pantalla se apague"
              >
                {kioskMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span>{kioskMode ? (wakeLockActive ? "Pantalla Activa" : "Salir Pantalla") : "Pantalla"}</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
                title="Imprimir resumen de cocina"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir</span>
              </button>
              <button
                type="button"
                onClick={handleExportCSV}
                className="px-3 py-2 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
                title="Descargar Excel CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          {/* Monitor de Recepción de Partes del Día (X/27 Aulas) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200/70 dark:border-slate-800 shadow-xs print:hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                  receptionStatus.allDone
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                }`}>
                  {receptionStatus.pct}%
                </div>
                <div className="text-left">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      Recepción de Aulas: {receptionStatus.totalSent} de {receptionStatus.totalExpected} registradas
                    </span>
                    {receptionStatus.allDone ? (
                      <span className="text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                        ✓ Todas las aulas listas
                      </span>
                    ) : (
                      <span className="text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded-full">
                        Faltan {receptionStatus.totalExpected - receptionStatus.totalSent} aulas
                      </span>
                    )}
                  </div>
                  <div className="w-full sm:w-64 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-1.5">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        receptionStatus.allDone ? "bg-emerald-500" : "bg-gradient-to-r from-blue-600 to-amber-500"
                      }`}
                      style={{ width: `${receptionStatus.pct}%` }}
                    />
                  </div>
                </div>
              </div>

              {!receptionStatus.allDone && (
                <div className="flex items-center gap-1.5 self-start sm:self-center">
                  <button
                    type="button"
                    onClick={handleCopyPendingClasses}
                    className="text-[11px] font-extrabold text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-950/40 hover:bg-green-100 px-2.5 py-1.5 rounded-xl border border-green-200 dark:border-green-800 flex items-center gap-1 transition-colors cursor-pointer active:scale-95"
                    title="Copiar aulas pendientes para enviar al grupo de profesores"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copiar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPendingClasses(!showPendingClasses)}
                    className="text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200/70 dark:border-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>{showPendingClasses ? "Ocultar pendientes" : "Ver pendientes"}</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showPendingClasses ? "rotate-180" : ""}`} />
                  </button>
                </div>
              )}
            </div>

            {showPendingClasses && !receptionStatus.allDone && (
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 animate-fade-in">
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-semibold text-left">
                  💡 Pulsa cualquier aula pendiente para abrir su parte y registrarla en 1 toque:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                  <div className="bg-pink-50/50 dark:bg-pink-950/15 border border-pink-100 dark:border-pink-900/30 rounded-xl p-2.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-pink-700 dark:text-pink-300 block mb-1.5">
                      🍼 Infantil Pendientes ({receptionStatus.pendingInfantil.length})
                    </span>
                    {receptionStatus.pendingInfantil.length === 0 ? (
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">✓ Infantil completo</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {receptionStatus.pendingInfantil.map(cl => (
                          <button
                            key={cl.label}
                            type="button"
                            onClick={() => onJumpToClass && onJumpToClass(cl)}
                            className="text-[10.5px] font-bold bg-white dark:bg-slate-900 text-pink-700 dark:text-pink-300 border border-pink-200/80 dark:border-pink-800/50 hover:bg-pink-100 dark:hover:bg-pink-950/60 px-2.5 py-1 rounded-lg active:scale-95 transition-all cursor-pointer"
                            title={`Registrar parte de ${cl.label} Infantil`}
                          >
                            {cl.label} →
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="bg-blue-50/50 dark:bg-blue-950/15 border border-blue-100 dark:border-blue-900/30 rounded-xl p-2.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700 dark:text-blue-300 block mb-1.5">
                      🎒 Primaria Pendientes ({receptionStatus.pendingPrimaria.length})
                    </span>
                    {receptionStatus.pendingPrimaria.length === 0 ? (
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">✓ Primaria completo</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {receptionStatus.pendingPrimaria.map(cl => (
                          <button
                            key={cl.label}
                            type="button"
                            onClick={() => onJumpToClass && onJumpToClass(cl)}
                            className="text-[10.5px] font-bold bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/50 hover:bg-blue-100 dark:hover:bg-blue-950/60 px-2.5 py-1 rounded-lg active:scale-95 transition-all cursor-pointer"
                            title={`Registrar parte de ${cl.label} Primaria`}
                          >
                            {cl.label} →
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Radar de Próximas Excursiones / Picnics (Próximos 7 días) */}
          {upcomingExcursions.length > 0 && (
            <div className="bg-gradient-to-r from-purple-50 to-indigo-50/70 dark:from-purple-950/30 dark:to-indigo-950/20 rounded-2xl p-3.5 border border-purple-200/80 dark:border-purple-800/50 shadow-xs print:hidden animate-fade-in">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-black uppercase tracking-wider text-purple-800 dark:text-purple-300 flex items-center gap-1.5">
                  🎒 Próximos Picnics Programados (7 días)
                </span>
                <span className="text-[10px] font-extrabold bg-purple-200/80 dark:bg-purple-900/70 text-purple-900 dark:text-purple-200 px-2 py-0.5 rounded-full">
                  {upcomingExcursions.length} {upcomingExcursions.length === 1 ? "día" : "días"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {upcomingExcursions.map(exc => {
                  const fechaTxt = new Date(exc.fecha + "T12:00:00").toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
                  return (
                    <button
                      key={exc.fecha}
                      type="button"
                      onClick={() => setSelectedDate(exc.fecha)}
                      className="flex items-center gap-2 bg-white dark:bg-slate-900 hover:bg-purple-50 dark:hover:bg-purple-950/50 border border-purple-200 dark:border-purple-800 rounded-xl px-3 py-2 text-left transition-all active:scale-95 shadow-xs cursor-pointer"
                      title="Ver detalle de este día en Cocina"
                    >
                      <div>
                        <div className="text-[11px] font-black text-purple-800 dark:text-purple-300 capitalize">
                          {fechaTxt} • {exc.totalPicnics} picnics {exc.especiales > 0 ? `(${exc.especiales} esp)` : ""}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          {exc.clases.join(" • ")}
                        </div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tarjeta Principal de Totales Esenciales de Cocina (Vista Inmediata: Total, Etapas y Cursos) */}
          <div className={`bg-gradient-to-br from-emerald-600 via-teal-700 to-blue-700 rounded-3xl ${kioskMode ? "p-7 sm:p-8 ring-4 ring-emerald-400/40" : "p-6"} text-white shadow-lg relative overflow-hidden print:bg-white print:text-black print:border-2 print:border-black print:p-4 animate-fade-in text-left transition-all`}>
            {/* Bloque 1: Total General y Totales por Etapa */}
            <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/20 pb-5 print:border-black">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-100 bg-white/10 px-3 py-1 rounded-full backdrop-blur-sm print:text-black print:bg-transparent">
                    🍽️ TOTAL COMEDOR
                  </span>
                  {kioskMode && (
                    <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400/25 text-amber-100 border border-amber-300/40 px-2.5 py-0.5 rounded-full print:hidden">
                      📺 Modo Pantalla {wakeLockActive ? "• Antiapagado ON" : ""}
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-3 mt-2">
                  <span className={`${kioskMode ? "text-7xl md:text-8xl" : "text-5xl md:text-6xl"} font-black tracking-tight transition-all`}>{stats.total}</span>
                  <span className="text-xl font-bold text-emerald-100 print:text-black">niños en total</span>
                </div>
              </div>

              {/* Diferenciado por etapa */}
              <div className="flex gap-3 text-xs font-bold w-full md:w-auto">
                <div className="flex-1 md:flex-none bg-white/15 backdrop-blur-sm rounded-2xl px-5 py-3 border border-white/10 text-center print:bg-slate-100 print:text-black min-w-[130px]">
                  <div className="text-[11px] text-pink-100 uppercase tracking-wider font-extrabold print:text-slate-600 flex items-center justify-center gap-1">
                    <span>🍼 Infantil</span>
                  </div>
                  <div className={`${kioskMode ? "text-4xl md:text-5xl" : "text-2xl md:text-3xl"} font-black mt-0.5 transition-all`}>{stats.totInf}</div>
                  <div className="text-[10px] text-emerald-100/80 font-medium">niños</div>
                </div>

                <div className="flex-1 md:flex-none bg-white/15 backdrop-blur-sm rounded-2xl px-5 py-3 border border-white/10 text-center print:bg-slate-100 print:text-black min-w-[130px]">
                  <div className="text-[11px] text-blue-100 uppercase tracking-wider font-extrabold print:text-slate-600 flex items-center justify-center gap-1">
                    <span>🎒 Primaria</span>
                  </div>
                  <div className={`${kioskMode ? "text-4xl md:text-5xl" : "text-2xl md:text-3xl"} font-black mt-0.5 transition-all`}>{stats.totPri}</div>
                  <div className="text-[10px] text-emerald-100/80 font-medium">niños</div>
                </div>
              </div>
            </div>

            {/* Bloque 2: Desglose Inmediato por Cursos y Grupos (Infantil y Primaria) */}
            <div className="relative z-10 pt-4 pb-2 border-b border-white/15 print:border-black space-y-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-100/90 print:text-slate-700 flex items-center justify-between">
                <span>📊 Desglose Inmediato por Cursos y Grupos:</span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {/* Bloque Infantil: Grupos Directos (1º A, 1º B, 1º C...) */}
                <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-3.5 border border-white/10 print:bg-slate-50 print:border-slate-300 space-y-2.5">
                  <div className="flex justify-between items-center pb-1 border-b border-white/10 print:border-slate-200">
                    <span className="text-[11px] font-black uppercase tracking-wider text-pink-200 print:text-slate-700 flex items-center gap-1.5">
                      <span>🍼 Infantil ({stats.totInf} niños en total)</span>
                    </span>
                    <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-pink-100 print:text-slate-600">
                      {stats.totalesCursosInfantil.map(c => (
                        <span key={c.curso} className="bg-white/10 px-2 py-0.5 rounded-md border border-white/10">
                          {c.curso} Inf: <strong>{c.total}</strong>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Resumen inmediato de Alergias, Dietas Blandas y Ausencias en Infantil */}
                  {(presentesInfantil.length > 0 || dietasBlandasInfantil.length > 0 || ausentesInfantil.length > 0) && (
                    <button
                      type="button"
                      onClick={() => scrollToDietDetail("Infantil")}
                      className="w-full flex flex-wrap items-center justify-between gap-1.5 bg-pink-500/25 hover:bg-pink-500/35 border border-pink-300/30 rounded-xl px-2.5 py-1.5 text-[10.5px] font-extrabold text-white transition-all active:scale-95 cursor-pointer print:bg-pink-50 print:text-black print:border-pink-200"
                      title="Ver el detalle de dietas blandas, alergias y ausencias de Infantil"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="bg-white/20 px-2 py-0.5 rounded-md">🥗 {presentesInfantil.length} alergias/esp</span>
                        <span className={`px-2 py-0.5 rounded-md ${dietasBlandasInfantil.length > 0 ? "bg-emerald-400/40 text-white font-black" : "bg-white/10 text-pink-100/80"}`}>
                          🍲 {dietasBlandasInfantil.length} {dietasBlandasInfantil.length === 1 ? "blanda" : "blandas"}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md ${ausentesInfantil.length > 0 ? "bg-red-500/50 text-white font-black" : "bg-white/10 text-pink-100/80"}`}>
                          🚫 {ausentesInfantil.length} {ausentesInfantil.length === 1 ? "falta" : "faltan"}
                        </span>
                      </div>
                      <span className="text-[10px] text-pink-100 underline print:hidden">Ver detalle ↓</span>
                    </button>
                  )}

                  {/* Los 3 grupos de cada curso de Infantil a golpe de vista rápido */}
                  <div className="space-y-2">
                    {stats.totalesCursosInfantil.map(c => (
                      <div key={c.curso} className="bg-white/10 rounded-xl p-2 border border-white/10 print:bg-white print:border-slate-200">
                        <div className="flex justify-between items-center text-[10.5px] font-bold text-pink-100 print:text-slate-600 mb-1.5 px-0.5">
                          <span className="uppercase tracking-wider font-extrabold">{c.curso} Infantil</span>
                          <span className="font-black text-white print:text-black bg-pink-500/30 px-2 py-0.5 rounded-md text-[11px]">
                            Total {c.curso}: {c.total} niños
                          </span>
                        </div>
                        {/* Los 3 grupos (A, B, C) */}
                        <div className="grid grid-cols-3 gap-1.5">
                          {c.grupos.map(g => (
                            <div key={g.clase} className="bg-white/15 rounded-lg py-1.5 px-2 text-center border border-white/10 print:bg-slate-100 shadow-xs">
                              <span className="text-[10px] font-bold text-pink-100 print:text-slate-600 block">{g.clase}</span>
                              <span className="text-lg md:text-xl font-black text-white print:text-black block">{g.total}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bloque Primaria: Cursos y Grupos */}
                <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-3.5 border border-white/10 print:bg-slate-50 print:border-slate-300 space-y-2.5">
                  <div className="flex justify-between items-center pb-1 border-b border-white/10 print:border-slate-200">
                    <span className="text-[11px] font-black uppercase tracking-wider text-blue-200 print:text-slate-700 flex items-center gap-1.5">
                      <span>🎒 Primaria ({stats.totPri} niños en total)</span>
                    </span>
                    <span className="text-[10px] bg-blue-500/30 text-blue-100 px-2 py-0.5 rounded-full font-extrabold print:text-black">
                      6 Cursos
                    </span>
                  </div>

                  {/* Resumen inmediato de Alergias, Dietas Blandas y Ausencias en Primaria */}
                  {(presentesPrimaria.length > 0 || dietasBlandasPrimaria.length > 0 || ausentesPrimaria.length > 0) && (
                    <button
                      type="button"
                      onClick={() => scrollToDietDetail("Primaria")}
                      className="w-full flex flex-wrap items-center justify-between gap-1.5 bg-blue-500/25 hover:bg-blue-500/35 border border-blue-300/30 rounded-xl px-2.5 py-1.5 text-[10.5px] font-extrabold text-white transition-all active:scale-95 cursor-pointer print:bg-blue-50 print:text-black print:border-blue-200"
                      title="Ver el detalle de dietas blandas, alergias y ausencias de Primaria"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="bg-white/20 px-2 py-0.5 rounded-md">🥗 {presentesPrimaria.length} alergias/esp</span>
                        <span className={`px-2 py-0.5 rounded-md ${dietasBlandasPrimaria.length > 0 ? "bg-emerald-400/40 text-white font-black" : "bg-white/10 text-blue-100/80"}`}>
                          🍲 {dietasBlandasPrimaria.length} {dietasBlandasPrimaria.length === 1 ? "blanda" : "blandas"}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md ${ausentesPrimaria.length > 0 ? "bg-red-500/50 text-white font-black" : "bg-white/10 text-blue-100/80"}`}>
                          🚫 {ausentesPrimaria.length} {ausentesPrimaria.length === 1 ? "falta" : "faltan"}
                        </span>
                      </div>
                      <span className="text-[10px] text-blue-100 underline print:hidden">Ver detalle ↓</span>
                    </button>
                  )}

                  {/* Resumen de Primaria por Cursos y Grupos Activos */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {stats.totalesCursosPrimaria.map(c => {
                      const tieneCat = c.totCatequesis > 0 || (catequesisSummary && catequesisSummary.cursosData.some(cd => cd.curso === c.curso));
                      return (
                        <div key={c.curso} className="bg-white/10 rounded-xl py-2 px-1.5 text-center border border-white/10 print:bg-white print:border-slate-200 shadow-xs flex flex-col justify-between">
                          <div>
                            <span className="text-[10px] font-bold text-blue-100 print:text-slate-600 block">{c.curso} Pri</span>
                            <span className="text-lg md:text-xl font-black text-white print:text-black block">{c.total}</span>
                            {tieneCat && (
                              <span className="text-[9.5px] font-black bg-amber-400/30 text-amber-100 print:text-amber-900 px-1.5 py-0.5 rounded-md inline-block mt-0.5">
                                📖 {c.totCatequesis} cat
                              </span>
                            )}
                          </div>
                          {/* Desglose de grupos con comensales si los hay */}
                          {(c.total > 0 || tieneCat) && (
                            <div className="mt-1 pt-1 border-t border-white/15 text-[9.5px] text-blue-100 font-semibold space-y-0.5">
                              {c.grupos.filter(g => g.total > 0 || tieneCat).map(g => (
                                <div key={g.clase} className="flex justify-between px-0.5 items-center">
                                  <span>{g.letra}:</span>
                                  <span className="text-right">
                                    <strong className="text-white print:text-black">{g.total}</strong>
                                    {tieneCat && (
                                      <span className="ml-1 text-[8.5px] text-amber-200 print:text-amber-800 font-bold">
                                        ({g.catequesis} cat)
                                      </span>
                                    )}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Bloque Especial: Turno de Robótica (Martes y Jueves) */}
            {roboticaSummary && (
              <div className="relative z-10 pt-3.5 pb-1 border-t border-white/15 print:border-black">
                <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-4 border border-white/20 print:bg-slate-50 print:border-slate-300 text-left space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-white/10 print:border-slate-200">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-cyan-400/20 text-cyan-200 print:text-black">
                        <Bot className="w-5 h-5 text-cyan-200 print:text-black" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black uppercase tracking-wider text-cyan-200 print:text-black">
                            🤖 Turno de Robótica • Comen Más Tarde:
                          </span>
                          <span className="bg-white/20 text-white print:text-black font-black px-2.5 py-0.5 rounded-full text-xs">
                            {roboticaSummary.total} niños en total
                          </span>
                        </div>
                        <span className="text-[11px] text-emerald-100/90 print:text-slate-700 font-semibold block mt-0.5">
                          {roboticaSummary.dayName}s: Van a robótica lo que supone que van al comedor pero más tarde (el profesorado los cuenta en el total de cada día).
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Desglose por aula */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {roboticaSummary.desglose.map(item => (
                      <div key={item.clase} className="bg-white/15 rounded-xl py-2 px-3 text-center border border-white/10 print:bg-white print:border-slate-200 shadow-xs">
                        <span className="text-[11px] font-extrabold text-cyan-100 print:text-slate-600 block">{item.clase}</span>
                        <span className="text-lg font-black text-white print:text-black block">{item.cantidad} niños</span>
                        <span className="text-[9.5px] text-emerald-100/80 print:text-slate-500 font-medium block">turno tardío</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Bloque Especial: Catequesis (Lunes en 4º / Martes en 3º de Primaria) */}
            {catequesisSummary && catequesisSummary.cursosData.map(cData => (
              <div key={cData.curso} className="relative z-10 pt-3.5 pb-1 border-t border-white/15 print:border-black">
                <div className="bg-amber-500/20 backdrop-blur-sm rounded-2xl p-4 border border-amber-300/30 print:bg-amber-50 print:border-amber-300 text-left space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-white/10 print:border-amber-200">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-amber-400/30 text-amber-100 print:text-amber-900">
                        <BookOpen className="w-5 h-5 text-amber-200 print:text-amber-900" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black uppercase tracking-wider text-amber-200 print:text-amber-900">
                            📖 Catequesis • {cData.diaTexto} ({cData.curso} de Primaria):
                          </span>
                          <span className="bg-amber-400/30 text-amber-100 print:text-amber-900 font-black px-2.5 py-0.5 rounded-full text-xs">
                            {cData.totalCatequesis} en catequesis de {cData.totalComensales} comensales en total
                          </span>
                        </div>
                        <span className="text-[11px] text-amber-100/90 print:text-slate-700 font-semibold block mt-0.5">
                          {cData.diaTexto}s en {cData.curso} de Primaria: Alumnos que asisten a catequesis y total de comensales (contados por el tutor/a en el total de comensales).
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Desglose por aula */}
                  <div className="grid grid-cols-3 gap-2">
                    {cData.desglose.map(item => (
                      <div key={item.clase} className="bg-white/15 rounded-xl py-2 px-3 text-center border border-white/10 print:bg-white print:border-amber-200 shadow-xs">
                        <span className="text-[11px] font-extrabold text-amber-100 print:text-slate-800 block">{item.clase}</span>
                        <div className="mt-1 flex flex-col items-center justify-center">
                          <span className="text-base sm:text-lg font-black text-white print:text-black block leading-tight">
                            {item.comensales} <span className="text-[10px] font-medium text-amber-100/80 print:text-slate-600">comensales</span>
                          </span>
                          <span className="text-xs sm:text-sm font-extrabold text-amber-200 print:text-amber-700 block mt-0.5">
                            📖 {item.catequesis} en catequesis
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}

            {/* Bloque 3: Fila Operativa Rápida: Docentes & Picnics */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-3 text-xs font-medium print:text-black print:border-slate-300">
              <div className="flex flex-wrap items-center gap-3">
                {stats.profesoresList && stats.profesoresList.length > 0 && (
                  <div className="flex items-center gap-1.5 text-emerald-100 print:text-black">
                    <UserCheck className="w-4 h-4 text-emerald-200 print:text-black" />
                    <span>Docentes ({stats.profesoresList.length}): <strong>{stats.profesoresList.map(p => p.nombre).join(", ")}</strong></span>
                    <span className="text-[10px] bg-white/15 px-2 py-0.5 rounded-full text-emerald-100 font-bold ml-1 print:text-slate-600 print:bg-slate-100">
                      Informativo • (+0 platos)
                    </span>
                  </div>
                )}

                {stats.totPicnics > 0 && (
                  <div className="flex items-center gap-1.5 text-purple-100 print:text-black">
                    <span className="bg-purple-500/40 text-purple-100 px-2.5 py-0.5 rounded-lg font-bold flex items-center gap-1">
                      🎒 Picnics (Excursión): <strong>{stats.totPicnics}</strong> ({stats.totInfPicnic} Infantil • {stats.totPriPicnic} Primaria)
                    </span>
                  </div>
                )}
              </div>

              {/* Soporte de métricas técnicas / print */}
              <div className="hidden">
                <span>totPicnicsEstandar: {stats.totPicnicsEstandar}</span>
                <span>totComedorEstandar: {stats.totComedorEstandar}</span>
                <span>totComedorEspecial: {stats.totComedorEspecial}</span>
                <span>totTickets: {stats.totTickets}</span>
              </div>
            </div>

            <UtensilsCrossed className="absolute -right-6 -bottom-6 w-40 h-40 text-white/5 rotate-12 pointer-events-none print:hidden" />
          </div>

          {!loading && !dataError && registros.length === 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-3xl p-10 text-center shadow-sm flex flex-col items-center justify-center gap-3 animate-fade-in">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <Calendar className="w-7 h-7" />
              </div>
              <h4 className="font-bold text-slate-800 dark:text-slate-100 text-base">No hay registros para el día {selectedDate}</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">No se ha registrado ninguna asistencia de comedor ni solicitud de picnic en esta fecha. Los totales permanecen a cero.</p>
            </div>
          )}

          {/* ========================================================================= */}
          {/* SECCIONES DESPLEGABLES BAJO DEMANDA ("Todo lo demás lo veo yo si quiero") */}
          {/* ========================================================================= */}

          {registros.length > 0 && (
            <div className="space-y-4">

              {/* 1. ACORDEÓN: DESGLOSE POR AULAS (INFANTIL Y PRIMARIA) */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200/70 dark:border-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowClasses(!showClasses)}
                  className="w-full px-5 py-4 flex justify-between items-center bg-slate-50/70 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left print:hidden"
                >
                  <div className="flex items-center gap-2.5">
                    <School className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                      Desglose Detallado por Aulas
                    </span>
                    <span className="text-[10px] bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-extrabold px-2 py-0.5 rounded-full">
                      {stats.infantil.length + stats.primaria.length} clases enviadas
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>{showClasses ? "Ocultar aulas" : "Ver aulas"}</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${showClasses ? "rotate-180" : ""}`} />
                  </div>
                </button>

                {(showClasses || kitchenMode === "detailed") && (
                  <div className="p-4 border-t border-slate-100 dark:border-slate-800 animate-fade-in print:border-none print:p-0">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print:grid-cols-2 print:gap-4">
                      {/* INFANTIL COL */}
                      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm overflow-hidden h-fit border border-pink-100/50 dark:border-pink-950/30 print:shadow-none print:border-slate-300 print:rounded-lg print-card">
                        <div className="bg-pink-50/60 dark:bg-pink-950/20 px-4 py-3 border-b border-pink-100 dark:border-pink-950/30 flex flex-col gap-2.5 print:bg-slate-100 print:border-slate-300">
                          <div className="flex justify-between items-center w-full">
                            <h3 className="font-bold text-pink-700 dark:text-pink-400 text-sm flex gap-2 items-center print:text-black">
                              <Shapes className="w-4 h-4 text-pink-500"/> INFANTIL
                            </h3>
                            <span className="text-[10px] bg-pink-100 dark:bg-pink-950 text-pink-800 dark:text-pink-300 px-2 py-0.5 rounded-full font-bold">{stats.infantil.length} grupos</span>
                          </div>
                          <div className="flex flex-wrap gap-2 text-[10.5px]">
                            <span className="bg-white/80 dark:bg-slate-900/80 px-2 py-0.5 rounded-md border border-pink-100/40 dark:border-pink-900/40 font-semibold text-pink-700 dark:text-pink-300 flex items-center gap-1">
                              🍽️ Menú Estándar: <strong className="font-bold text-pink-900 dark:text-white">{stats.totInfComedorEstandar}</strong>
                            </span>
                            <span className="bg-white/80 dark:bg-slate-900/80 px-2 py-0.5 rounded-md border border-pink-100/40 dark:border-pink-900/40 font-semibold text-pink-700 dark:text-pink-300 flex items-center gap-1">
                              🥗 Especial: <strong className="font-bold text-pink-900 dark:text-white">{stats.totInfComedorEspecial}</strong>
                            </span>
                            <span className="bg-white/80 dark:bg-slate-900/80 px-2 py-0.5 rounded-md border border-pink-100/40 dark:border-pink-900/40 font-semibold text-purple-700 dark:text-purple-300 flex items-center gap-1">
                              🎒 Picnic: <strong className="font-bold text-purple-900 dark:text-white">{stats.totInfPicnic}</strong>
                            </span>
                            <span className="bg-white/80 dark:bg-slate-900/80 px-2 py-0.5 rounded-md border border-pink-100/40 dark:border-pink-900/40 font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                              🎫 Tickets: <strong className="font-bold text-amber-900 dark:text-white">{stats.totInfTickets}</strong>
                            </span>
                            <span className="bg-pink-600 text-white px-2 py-0.5 rounded-md font-bold flex items-center gap-1 print:bg-pink-600 ml-auto">
                              Total: <strong>{stats.totInf}</strong>
                            </span>
                          </div>
                        </div>
                        <div className="divide-y divide-pink-50/50 dark:divide-pink-950/10">
                          {stats.infantil.length > 0 ? (
                            stats.infantil.map(renderRow)
                          ) : (
                            <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs italic">Sin datos de Infantil hoy.</div>
                          )}
                        </div>
                      </div>

                      {/* PRIMARIA COL */}
                      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm overflow-hidden h-fit border border-blue-100/50 dark:border-blue-950/30 print:shadow-none print:border-slate-300 print:rounded-lg print-card">
                        <div className="bg-blue-50/60 dark:bg-blue-950/20 px-4 py-3 border-b border-blue-100 dark:border-blue-950/30 flex flex-col gap-2.5 print:bg-slate-100 print:border-slate-300">
                          <div className="flex justify-between items-center w-full">
                            <h3 className="font-bold text-blue-700 dark:text-blue-400 text-sm flex gap-2 items-center print:text-black">
                              <Backpack className="w-4 h-4 text-blue-500"/> PRIMARIA
                            </h3>
                            <span className="text-[10px] bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 px-2 py-0.5 rounded-full font-bold">{stats.primaria.length} grupos</span>
                          </div>
                          <div className="flex flex-wrap gap-2 text-[10.5px]">
                            <span className="bg-white/80 dark:bg-slate-900/80 px-2 py-0.5 rounded-md border border-blue-100/40 dark:border-blue-900/40 font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1">
                              🍽️ Menú Estándar: <strong className="font-bold text-blue-900 dark:text-white">{stats.totPriComedorEstandar}</strong>
                            </span>
                            <span className="bg-white/80 dark:bg-slate-900/80 px-2 py-0.5 rounded-md border border-blue-100/40 dark:border-blue-900/40 font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1">
                              🥗 Especial: <strong className="font-bold text-blue-900 dark:text-white">{stats.totPriComedorEspecial}</strong>
                            </span>
                            <span className="bg-white/80 dark:bg-slate-900/80 px-2 py-0.5 rounded-md border border-blue-100/40 dark:border-blue-900/40 font-semibold text-purple-700 dark:text-purple-300 flex items-center gap-1">
                              🎒 Picnic: <strong className="font-bold text-purple-900 dark:text-white">{stats.totPriPicnic}</strong>
                            </span>
                            <span className="bg-white/80 dark:bg-slate-900/80 px-2 py-0.5 rounded-md border border-blue-100/40 dark:border-blue-900/40 font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                              🎫 Tickets: <strong className="font-bold text-amber-900 dark:text-white">{stats.totPriTickets}</strong>
                            </span>
                            <span className="bg-blue-600 text-white px-2 py-0.5 rounded-md font-bold flex items-center gap-1 print:bg-blue-600 ml-auto">
                              Total: <strong>{stats.totPri}</strong>
                            </span>
                          </div>
                        </div>
                        <div className="divide-y divide-blue-50/50 dark:divide-blue-950/10">
                          {stats.primaria.length > 0 ? (
                            stats.primaria.map(renderRow)
                          ) : (
                            <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs italic">Sin datos de Primaria hoy.</div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. ACORDEÓN (ABIERTO POR DEFECTO): FICHA COMPLETA DE DIETAS, BLANDAS, ALERGIAS Y AUSENCIAS */}
              <div id="ficha-dietas-cocina" className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border-2 border-emerald-200/70 dark:border-emerald-900/50 overflow-hidden scroll-mt-24">
                <button
                  type="button"
                  onClick={() => setShowDietDetail(!showDietDetail)}
                  className="w-full px-4 sm:px-5 py-4 flex flex-wrap justify-between items-center gap-2 bg-emerald-50/50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors text-left print:hidden"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <ClipboardCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="font-black text-xs text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                      Dietas Blandas, Alergias y Ausencias
                    </span>
                    <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-extrabold px-2 py-0.5 rounded-full">
                      🥗 {presentes.length} especiales
                    </span>
                    <span className="text-[10px] bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-extrabold px-2 py-0.5 rounded-full">
                      🍲 {dietasBlandas.length} blandas
                    </span>
                    <span className="text-[10px] bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-300 font-extrabold px-2 py-0.5 rounded-full">
                      🚫 {ausentes.length} ausentes
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>{showDietDetail ? "Ocultar" : "Ver ficha"}</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${showDietDetail ? "rotate-180" : ""}`} />
                  </div>
                </button>

                {(showDietDetail || kitchenMode === "detailed") && (
                  <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 space-y-5 animate-fade-in print:border-none print:p-0">

                    {/* Selector rápido por Etapa (Todas | Infantil | Primaria) */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/70 p-2 rounded-2xl border border-slate-200/70 dark:border-slate-700 print:hidden">
                      <span className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider pl-2">
                        Filtrar cocina por etapa:
                      </span>
                      <div className="grid grid-cols-3 gap-1.5 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={() => { triggerHaptic(8); setDietStageFilter("all"); }}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition-all cursor-pointer ${
                            dietStageFilter === "all"
                              ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm"
                              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          Todas ({presentes.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => { triggerHaptic(8); setDietStageFilter("Infantil"); }}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition-all cursor-pointer ${
                            dietStageFilter === "Infantil"
                              ? "bg-pink-600 text-white shadow-sm shadow-pink-500/25"
                              : "bg-white dark:bg-slate-900 text-pink-700 dark:text-pink-300 border border-pink-200 dark:border-pink-900/60"
                          }`}
                        >
                          🍼 Infantil ({presentesInfantil.length} / {ausentesInfantil.length}F)
                        </button>
                        <button
                          type="button"
                          onClick={() => { triggerHaptic(8); setDietStageFilter("Primaria"); }}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition-all cursor-pointer ${
                            dietStageFilter === "Primaria"
                              ? "bg-blue-600 text-white shadow-sm shadow-blue-500/25"
                              : "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60"
                          }`}
                        >
                          🎒 Primaria ({presentesPrimaria.length} / {ausentesPrimaria.length}F)
                        </button>
                      </div>
                    </div>

                    {/* BLOQUE PRIORITARIO: Dietas Blandas + Ausentes (No preparar) visibles arriba */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {/* Dietas Blandas */}
                      <div className="bg-emerald-50/40 dark:bg-emerald-950/15 border border-emerald-200/70 dark:border-emerald-900/40 rounded-2xl p-4 space-y-3 text-left">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-emerald-200/50 dark:border-emerald-900/40">
                          <h4 className="font-black text-emerald-900 dark:text-emerald-300 text-xs flex items-center gap-2 uppercase tracking-wider">
                            <span>🍲</span>
                            <span>Dietas Blandas ({filteredDietasBlandas.length})</span>
                          </h4>
                          <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-400">
                            {dietasBlandasInfantil.length} Inf • {dietasBlandasPrimaria.length} Pri
                          </span>
                        </div>
                        {filteredDietasBlandas.length === 0 ? (
                          <div className="py-3 text-center text-slate-400 dark:text-slate-500 italic text-xs">
                            No hay solicitudes de dieta blanda{dietStageFilter !== "all" ? ` en ${dietStageFilter}` : ""} hoy.
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                            {filteredDietasBlandas.map((dbStudent, idx) => (
                              <div key={`db-${idx}`} className="p-2.5 bg-white dark:bg-slate-900 border border-emerald-200/70 dark:border-emerald-900/40 rounded-xl flex justify-between items-center gap-2 text-xs shadow-xs">
                                <div className="min-w-0">
                                  <span className="font-extrabold text-emerald-900 dark:text-emerald-300 block truncate">{dbStudent.nombre}</span>
                                  <span className="text-[10.5px] text-slate-500 dark:text-slate-400 font-medium">{dbStudent.nota}</span>
                                </div>
                                <span className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                                  dbStudent.etapa === "Infantil"
                                    ? "bg-pink-100 dark:bg-pink-950/60 text-pink-800 dark:text-pink-300 border border-pink-200/70 dark:border-pink-800/60"
                                    : "bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60"
                                }`}>
                                  {dbStudent.clase} • {dbStudent.etapa}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Ausencias de Alumnos Especiales */}
                      <div className="bg-red-50/40 dark:bg-red-950/15 border border-red-200/70 dark:border-red-900/40 rounded-2xl p-4 space-y-3 text-left">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-red-200/50 dark:border-red-900/40">
                          <h4 className="font-black text-red-900 dark:text-red-300 text-xs flex items-center gap-2 uppercase tracking-wider">
                            <UserX className="w-4 h-4 text-red-500" />
                            <span>Ausentes - No preparar ({filteredAusentes.length})</span>
                          </h4>
                          <span className="text-[10px] font-extrabold text-red-700 dark:text-red-400">
                            {ausentesInfantil.length} Inf • {ausentesPrimaria.length} Pri
                          </span>
                        </div>
                        {filteredAusentes.length === 0 ? (
                          <div className="py-3 text-center text-slate-400 dark:text-slate-500 italic text-xs">
                            No hay ausencias de alumnos especiales{dietStageFilter !== "all" ? ` en ${dietStageFilter}` : ""} hoy.
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                            {filteredAusentes.map((aStudent, idx) => (
                              <div key={`aus-${idx}`} className="p-2.5 bg-white dark:bg-slate-900 border border-red-200/70 dark:border-red-900/40 rounded-xl flex justify-between items-center gap-2 text-xs shadow-xs">
                                <div className="min-w-0">
                                  <span className="font-extrabold text-slate-700 dark:text-slate-300 line-through block truncate">{aStudent.nombre}</span>
                                  <span className="text-[10.5px] text-red-600/90 dark:text-red-400 font-semibold">{aStudent.nota}</span>
                                </div>
                                <span className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                                  aStudent.etapa === "Infantil"
                                    ? "bg-pink-100 dark:bg-pink-950/60 text-pink-800 dark:text-pink-300 border border-pink-200/70 dark:border-pink-800/60"
                                    : "bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60"
                                }`}>
                                  {aStudent.clase} • {aStudent.etapa}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {/* Resumen de Alergias y Dietas Especiales (Totales por tipo diferenciados por etapa) */}
                    {filteredAllergySummary.length > 0 && (
                      <div className="bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-2 border-b border-slate-200/60 dark:border-slate-800">
                          <div className="text-left">
                            <h4 className="font-extrabold text-xs text-slate-800 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
                              <Salad className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              <span>Resumen de Alérgenos y Dietas {dietStageFilter !== "all" ? `(${dietStageFilter})` : "(Totales por Tipo)"}</span>
                            </h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                              Diferenciados por etapa: <strong className="text-pink-600 dark:text-pink-400">{presentesInfantil.length} Infantil</strong> • <strong className="text-blue-600 dark:text-blue-400">{presentesPrimaria.length} Primaria</strong>
                            </p>
                          </div>
                          <span className="text-[11px] bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 font-extrabold px-2.5 py-0.5 rounded-full">
                            {filteredPresentes.length} {filteredPresentes.length === 1 ? "comensal" : "comensales"} {dietStageFilter !== "all" ? `en ${dietStageFilter}` : "en total"}
                          </span>
                        </div>

                        {/* Tarjetas de Totales por Alérgeno */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {filteredAllergySummary.map(item => (
                            <div
                              key={item.key}
                              className="p-3 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl flex items-center justify-between shadow-xs text-left"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="text-xl shrink-0">{item.icon}</span>
                                <div>
                                  <div className="font-bold text-xs text-slate-800 dark:text-slate-200">
                                    {item.label}
                                  </div>
                                  <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1.5 mt-0.5">
                                    <span className="text-pink-600 dark:text-pink-400 font-bold">{item.infantil} Infantil</span>
                                    <span>•</span>
                                    <span className="text-blue-600 dark:text-blue-400 font-bold">{item.primaria} Primaria</span>
                                  </div>
                                </div>
                              </div>
                              <div className="text-right pl-2">
                                <span className="text-xl font-black text-slate-900 dark:text-white">
                                  {dietStageFilter === "all" ? item.total : item.displayTotal}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Matriz de Emplatado por Alergia con Checklist Interactivo */}
                    {Object.keys(filteredConsolidatedDietGroups).length > 0 && (() => {
                      const allTrayKeys = [];
                      Object.entries(filteredConsolidatedDietGroups).forEach(([dietName, pupils]) => {
                        pupils.forEach((p, idx) => allTrayKeys.push(`${dietName}_${p.etapa}_${p.clase}_${p.nombre}_${idx}`));
                      });
                      const totalTrays = allTrayKeys.length;
                      const doneTrays = allTrayKeys.filter(k => platedMap[k]).length;
                      const pctTrays = totalTrays > 0 ? Math.round((doneTrays / totalTrays) * 100) : 0;

                      return (
                        <div className="bg-amber-50/40 dark:bg-amber-950/10 border border-amber-200/60 dark:border-amber-900/30 rounded-2xl p-4 space-y-3">
                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                            <div className="text-left">
                              <h4 className="font-extrabold text-xs text-amber-900 dark:text-amber-300 uppercase tracking-wider flex items-center gap-2">
                                <Salad className="w-4 h-4 text-amber-600" /> Matriz de Emplatado: Dietas Confirmadas {dietStageFilter !== "all" ? `(${dietStageFilter})` : ""}
                              </h4>
                              <div className="flex items-center gap-2 mt-1 print:hidden">
                                <span className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-full ${
                                  doneTrays === totalTrays && totalTrays > 0
                                    ? "bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300"
                                    : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                                }`}>
                                  ✓ {doneTrays} de {totalTrays} bandejas emplatadas ({pctTrays}%)
                                </span>
                                {doneTrays > 0 && (
                                  <button
                                    type="button"
                                    onClick={resetPlated}
                                    className="text-[10px] font-bold text-slate-500 hover:text-red-600 underline cursor-pointer"
                                  >
                                    Reiniciar
                                  </button>
                                )}
                              </div>
                            </div>
                            {setView && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (setSettingsInitialTab) setSettingsInitialTab("roster");
                                  setView("settings");
                                }}
                                className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:text-indigo-800 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 shadow-xs cursor-pointer active:scale-95 print:hidden"
                                title="Gestionar fichas de alérgicos y patrones de asistencia"
                              >
                                <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                                <span>Editar Alérgicos (Admin)</span>
                              </button>
                            )}
                          </div>

                          <div className="w-full h-1.5 bg-amber-100 dark:bg-slate-800 rounded-full overflow-hidden print:hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${doneTrays === totalTrays && totalTrays > 0 ? "bg-emerald-500" : "bg-amber-500"}`}
                              style={{ width: `${pctTrays}%` }}
                            />
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {Object.entries(filteredConsolidatedDietGroups).map(([dietName, pupils]) => (
                              <div key={dietName} className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-amber-200/60 dark:border-slate-800 shadow-xs text-xs">
                                <div className="flex justify-between items-start font-bold border-b border-slate-100 dark:border-slate-800 pb-1.5 mb-1.5">
                                  <span className="text-amber-800 dark:text-amber-400">{dietName}</span>
                                  <span className="text-[10px] bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-extrabold px-1.5 py-0.5 rounded">
                                    {pupils.length} {pupils.length === 1 ? "ración" : "raciones"}
                                  </span>
                                </div>
                                <div className="space-y-1">
                                  {pupils.map((p, idx) => {
                                    const trayKey = `${dietName}_${p.etapa}_${p.clase}_${p.nombre}_${idx}`;
                                    const isPlated = !!platedMap[trayKey];
                                    return (
                                      <button
                                        key={trayKey}
                                        type="button"
                                        onClick={() => togglePlated(trayKey)}
                                        className={`w-full flex justify-between items-center text-[11px] px-2 py-1.5 rounded-lg border transition-all text-left cursor-pointer active:scale-95 ${
                                          isPlated
                                            ? "bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 line-through opacity-80"
                                            : "bg-slate-50/50 dark:bg-slate-800/40 border-transparent hover:border-amber-200 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300"
                                        }`}
                                      >
                                        <span className="font-semibold truncate mr-2 flex items-center gap-1.5">
                                          <span className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                                            isPlated
                                              ? "bg-emerald-500 border-emerald-500 text-white"
                                              : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                                          }`}>
                                            {isPlated && <Check className="w-3 h-3 stroke-[3]" />}
                                          </span>
                                          <span className="truncate">{p.nombre}</span>
                                        </span>
                                        <span className={`font-bold shrink-0 text-[10px] px-1.5 py-0.5 rounded no-underline ${
                                          p.etapa === "Infantil"
                                            ? "bg-pink-100 dark:bg-pink-950/60 text-pink-800 dark:text-pink-300"
                                            : "bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300"
                                        }`}>
                                          {p.clase} • {p.etapa}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* 3. ACORDEÓN: OBSERVACIONES E INCIDENCIAS DEL DÍA */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200/70 dark:border-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowObservations(!showObservations)}
                  className="w-full px-5 py-4 flex justify-between items-center bg-slate-50/70 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left print:hidden"
                >
                  <div className="flex items-center gap-2.5">
                    <Info className="w-4 h-4 text-amber-500" />
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                      Observaciones y Notas / Incidencias del Día
                    </span>
                    {rosterSpecialsList.observaciones.length > 0 ? (
                      <span className="text-[10px] bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-extrabold px-2 py-0.5 rounded-full">
                        {rosterSpecialsList.observaciones.length} {rosterSpecialsList.observaciones.length === 1 ? "nota" : "notas"}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-semibold">Sin notas</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>{showObservations ? "Ocultar notas" : "Ver notas"}</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${showObservations ? "rotate-180" : ""}`} />
                  </div>
                </button>

                {(showObservations || kitchenMode === "detailed") && (
                  <div className="p-5 border-t border-slate-100 dark:border-slate-800 space-y-4 animate-fade-in print:border-none print:p-0 text-left">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        Comentarios e incidencias enviadas por los profesores:
                      </span>
                      <a 
                        href="https://comedorcsb-incidencias.vercel.app/" 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-300/40 dark:border-amber-700/40 px-3 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>Portal de Incidencias</span>
                        <ExternalLink className="w-3 h-3 opacity-70" />
                      </a>
                    </div>

                    {rosterSpecialsList.observaciones.length === 0 ? (
                      <div className="py-6 text-center text-slate-400 dark:text-slate-500 italic text-xs">
                        Sin observaciones o incidencias reportadas hoy por el profesorado.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                        {rosterSpecialsList.observaciones.map((obs, idx) => (
                          <div key={idx} className="p-3 bg-blue-50/30 dark:bg-blue-950/10 border border-blue-100/50 dark:border-blue-900/20 rounded-xl space-y-1.5 print:bg-white print:border-slate-300">
                            <div className="flex justify-between items-center text-[10px] font-extrabold text-blue-800 dark:text-blue-400 uppercase tracking-wider">
                              <span>Aula: {obs.clase} ({obs.etapa})</span>
                              <span className="text-slate-400 dark:text-slate-500">{obs.profesor}</span>
                            </div>
                            <p className="text-xs text-slate-700 dark:text-slate-300 font-bold italic">
                              "{obs.texto}"
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

            </div>
          )}
        </>
      ) : (
        /* GRÁFICO HISTORIAL DE TENDENCIAS (SVG Nativo leyendo de totales_diarios) */
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/60 dark:border-slate-800 space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">Tendencias de Asistencia Semanal</h3>
              <p className="text-xs text-slate-400 dark:text-slate-500">Evolución de platos totales en los últimos 7 días registrados</p>
            </div>
            {loadingHistory && <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />}
          </div>

          {loadingHistory ? (
            <div className="h-64 flex items-center justify-center text-slate-400 animate-pulse text-sm">Compilando datos históricos...</div>
          ) : historyData.length < 2 ? (
            <div className="h-64 flex flex-col items-center justify-center text-slate-400 text-center gap-2 p-6">
              <FileSpreadsheet className="w-12 h-12 text-slate-300 dark:text-slate-700" />
              <p className="text-sm">Se necesitan al menos registros de 2 días diferentes para trazar tendencias.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Contenedor del Gráfico SVG */}
              <div className="relative h-64 w-full bg-slate-50/50 dark:bg-slate-950/20 rounded-xl border border-slate-100 dark:border-slate-800 p-2">
                <svg viewBox="0 0 500 240" className="w-full h-full overflow-visible" style={{ fontFamily: 'Outfit' }}>
                  {/* Definición de gradiente de fondo */}
                  <defs>
                    <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#4f46e5" stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  {/* Calcular dimensiones y puntos */}
                  {(() => {
                    const chartWidth = 440;
                    const chartHeight = 180;
                    const paddingLeft = 45;
                    const paddingTop = 20;
                    
                    const maxVal = Math.max(...historyData.map(d => d.total)) * 1.15 || 100;
                    const minVal = 0;
                    const valRange = maxVal - minVal;

                    // Ejes horizontales
                    const yLines = [0, 0.25, 0.5, 0.75, 1];
                    
                    // Coordenadas de puntos
                    const points = historyData.map((d, index) => {
                      const x = paddingLeft + (index * (chartWidth / (historyData.length - 1)));
                      const y = paddingTop + chartHeight - ((d.total - minVal) / valRange * chartHeight);
                      return { x, y, val: d.total, date: d.fecha };
                    });

                    const polylinePoints = points.map(p => `${p.x},${p.y}`).join(" ");
                    
                    // Puntos de área de relleno
                    const fillPoints = `${points[0].x},${paddingTop + chartHeight} ` + 
                                       polylinePoints + 
                                       ` ${points[points.length - 1].x},${paddingTop + chartHeight}`;

                    return (
                      <>
                        {/* Líneas horizontales de red */}
                        {yLines.map((pct, idx) => {
                          const y = paddingTop + chartHeight - (pct * chartHeight);
                          const valLabel = Math.round(minVal + (pct * valRange));
                          return (
                            <g key={idx} className="opacity-40 dark:opacity-20">
                              <line x1={paddingLeft} y1={y} x2={paddingLeft + chartWidth} y2={y} stroke="#94a3b8" strokeWidth="1" strokeDasharray="4 4" />
                              <text x={paddingLeft - 8} y={y + 4} textAnchor="end" fill="#64748b" className="text-[10px] font-bold">{valLabel}</text>
                            </g>
                          );
                        })}

                        {/* Área sombreada bajo la curva */}
                        <polygon points={fillPoints} fill="url(#chartGrad)" />

                        {/* Línea principal */}
                        <polyline points={polylinePoints} fill="none" stroke="#4f46e5" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />

                        {/* Puntos y etiquetas de texto */}
                        {points.map((p, idx) => (
                          <g key={idx} className="group">
                            {/* Círculo interior */}
                            <circle cx={p.x} cy={p.y} r="5" fill="#4f46e5" stroke="#ffffff" strokeWidth="1.5" className="cursor-pointer transition-all hover:r-7" />
                            {/* Valor encima del punto */}
                            <text x={p.x} y={p.y - 10} textAnchor="middle" fill="#4f46e5" className="text-[10px] font-black dark:fill-blue-350">{p.val}</text>
                            {/* Etiqueta de fecha en eje X */}
                            <text x={p.x} y={paddingTop + chartHeight + 18} textAnchor="middle" fill="#64748b" className="text-[9px] font-bold">
                              {p.date.slice(5)}
                            </text>
                          </g>
                        ))}
                      </>
                    );
                  })()}
                </svg>
              </div>
              
              {/* Tabla de registros históricos resumidos */}
              <div className="border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden text-xs">
                <div className="grid grid-cols-4 bg-slate-50 dark:bg-slate-800 p-2.5 font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  <span>Fecha</span>
                  <span className="text-center">Infantil</span>
                  <span className="text-center">Primaria</span>
                  <span className="text-center">Total Platos</span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {historyData.map((day, idx) => (
                    <div key={idx} className="grid grid-cols-4 p-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 font-medium">
                      <span className="text-slate-800 dark:text-slate-200 font-bold">{new Date(day.fecha + "T12:00:00").toLocaleDateString("es-ES", { day: 'numeric', month: 'short' })}</span>
                      <span className="text-center text-pink-600 dark:text-pink-400">{day.totInf || 0}</span>
                      <span className="text-center text-blue-600 dark:text-blue-400">{day.totPri || 0}</span>
                      <span className="text-center text-slate-900 dark:text-slate-100 font-black">{day.total || 0}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
{/* Firmas de impresión (Cocina/Dirección) */}
      <div className="print-signature-area">
        <div className="signature-box">Firma Responsable Cocina</div>
        <div className="signature-box">Firma Dirección de Centro</div>
      </div>
    </div>
  );
}

function SettingsView({ settings, onSave, onReset, db, showToast, currentUser, initialTab = "roster" }) {
  const [settingsTab, setSettingsTab] = useState(initialTab || "roster"); // "roster" | "general" | "activities"

  useEffect(() => {
    if (initialTab) {
      setSettingsTab(initialTab);
    }
  }, [initialTab]);

  const [searchTerm, setSearchTerm] = useState("");
  const [filterEtapa, setFilterEtapa] = useState("all"); // "all" | "Infantil" | "Primaria"
  const [filterPatron, setFilterPatron] = useState("all"); // "all" | "fijo" | "no_comedor"
  const [showAddForm, setShowAddForm] = useState(false);

  const [maxComensales, setMaxComensales] = useState(settings.maxComensales);
  const [letrasInput, setLetrasInput] = useState(settings.letras.join(", "));
  const [cursosInfantilInput, setCursosInfantilInput] = useState(settings.cursosInfantil.join(", "));
  const [cursosPrimariaInput, setCursosPrimariaInput] = useState(settings.cursosPrimaria.join(", "));
  const [menuUrlInput, setMenuUrlInput] = useState(settings.menuUrl || "https://drive.google.com/file/d/1VJPKG-rAouCZ-VM1wiFigqdDh3iJ3S61/view?usp=drive_link");
  const [incidenciasUrlInput, setIncidenciasUrlInput] = useState(settings.incidenciasUrl || "https://comedorcsb-incidencias.vercel.app/");

  // Roster permanente de alumnos
  const [roster, setRoster] = useState([]);
  const [nuevoAlumno, setNuevoAlumno] = useState({ 
    nombre: "", 
    etapa: "Primaria", 
    curso: "3º", 
    letra: "A", 
    nota: "", 
    dietaBlanda: false, 
    tipoHabitual: "no_comedor", 
    alergias: [],
    telefono: "",
    medicacion: "",
    indicaciones: ""
  });
  const [editingStudent, setEditingStudent] = useState(null);

  // Estados para gestión de actividades extra
  const [editingActivity, setEditingActivity] = useState(null);
  const [formActivityNombre, setFormActivityNombre] = useState("");
  const [formActivityEtapa, setFormActivityEtapa] = useState("Primaria");
  const [formActivityIcon, setFormActivityIcon] = useState("BookOpen");
  const [formActivitySchedule, setFormActivitySchedule] = useState({});

  // Escuchar Roster permanente en tiempo real
  useEffect(() => {
    const q = query(collection(db, "alumnos_especiales"));
    const unsubscribe = onSnapshot(q, (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setRoster(data);
    }, (err) => {
      console.error("Error cargando Roster en SettingsView:", err);
    });
    return () => unsubscribe();
  }, [db]);

  // Cursos dinámicos para el formulario de añadir estudiante
  const cursosFormInput = useMemo(() => {
    if (nuevoAlumno.etapa === "Infantil") return settings.cursosInfantil;
    if (nuevoAlumno.etapa === "Primaria") return settings.cursosPrimaria;
    return [];
  }, [nuevoAlumno.etapa, settings]);

  // Asegurar que el curso por defecto del formulario es coherente
  useEffect(() => {
    if (cursosFormInput.length > 0 && !cursosFormInput.includes(nuevoAlumno.curso)) {
      setNuevoAlumno(prev => ({ ...prev, curso: cursosFormInput[0] }));
    }
  }, [cursosFormInput, nuevoAlumno.curso]);

  const handleSaveGeneral = () => {
    const letras = letrasInput.split(",").map(x => x.trim().toUpperCase()).filter(Boolean);
    const cursosInfantil = cursosInfantilInput.split(",").map(x => x.trim()).filter(Boolean);
    const cursosPrimaria = cursosPrimariaInput.split(",").map(x => x.trim()).filter(Boolean);

    if (letras.length === 0 || cursosInfantil.length === 0 || cursosPrimaria.length === 0) {
      alert("Por favor, asegúrate de que todos los listados tengan al menos un valor.");
      return;
    }

    onSave({
      ...settings,
      maxComensales: Number(maxComensales) || 35,
      letras,
      cursosInfantil,
      cursosPrimaria,
      menuUrl: menuUrlInput.trim() || "https://drive.google.com/file/d/1VJPKG-rAouCZ-VM1wiFigqdDh3iJ3S61/view?usp=drive_link",
      incidenciasUrl: incidenciasUrlInput.trim() || "https://comedorcsb-incidencias.vercel.app/"
    });
    showToast("Ajustes generales guardados correctamente.", "success");
  };

  const handleAddAlumnoRoster = async () => {
    if (!nuevoAlumno.nombre.trim()) {
      showToast("Debes introducir el nombre del alumno.", "warning");
      return;
    }

    const alergiasFinal = [...nuevoAlumno.alergias];
    if (nuevoAlumno.nota.trim()) {
      alergiasFinal.push(nuevoAlumno.nota.trim());
    }

    try {
      const docRef = doc(collection(db, "alumnos_especiales"));
      await setDoc(docRef, {
        nombre: nuevoAlumno.nombre.trim(),
        etapa: nuevoAlumno.etapa,
        curso: nuevoAlumno.curso,
        letra: nuevoAlumno.letra,
        nota: alergiasFinal.join(", "),
        dietaBlanda: Boolean(nuevoAlumno.dietaBlanda),
        tipoHabitual: nuevoAlumno.tipoHabitual || "no_comedor",
        telefono: nuevoAlumno.telefono ? nuevoAlumno.telefono.trim() : "",
        medicacion: nuevoAlumno.medicacion ? nuevoAlumno.medicacion.trim() : "",
        indicaciones: nuevoAlumno.indicaciones ? nuevoAlumno.indicaciones.trim() : ""
      });

      setNuevoAlumno({ 
        nombre: "", etapa: "Primaria", curso: "3º", letra: "A", 
        nota: "", dietaBlanda: false, tipoHabitual: "no_comedor", alergias: [],
        telefono: "", medicacion: "", indicaciones: ""
      });
      showToast("Alumno añadido al Roster permanentemente.", "success");
    } catch (err) {
      console.error(err);
      showToast("Error al guardar alumno en la base de datos.", "error");
    }
  };

  const handleSaveEditAlumno = async () => {
    if (!editingStudent || !editingStudent.nombre.trim()) {
      showToast("El nombre del alumno es obligatorio.", "warning");
      return;
    }
    try {
      const docRef = doc(db, "alumnos_especiales", editingStudent.id);
      await setDoc(docRef, {
        nombre: editingStudent.nombre.trim(),
        etapa: editingStudent.etapa,
        curso: editingStudent.curso,
        letra: editingStudent.letra,
        nota: editingStudent.nota || "",
        dietaBlanda: Boolean(editingStudent.dietaBlanda),
        tipoHabitual: editingStudent.tipoHabitual || "no_comedor",
        telefono: editingStudent.telefono ? editingStudent.telefono.trim() : "",
        medicacion: editingStudent.medicacion ? editingStudent.medicacion.trim() : "",
        indicaciones: editingStudent.indicaciones ? editingStudent.indicaciones.trim() : ""
      }, { merge: true });

      setEditingStudent(null);
      showToast("Ficha del alumno actualizada con éxito.", "success");
    } catch (err) {
      console.error(err);
      showToast("Error al actualizar la ficha del alumno.", "error");
    }
  };

  const handleDeleteAlumnoRoster = async (id) => {
    if (!confirm("¿Seguro que deseas eliminar a este alumno del Roster de alérgenos?")) return;
    try {
      await deleteDoc(doc(db, "alumnos_especiales", id));
      showToast("Alumno eliminado del Roster permanente.", "info");
    } catch (err) {
      console.error(err);
      showToast("Error al eliminar alumno.", "error");
    }
  };

  const handleUpdateAlumnoRosterFrecuencia = async (id, nuevaFrecuencia) => {
    try {
      const docRef = doc(db, "alumnos_especiales", id);
      await setDoc(docRef, { tipoHabitual: nuevaFrecuencia }, { merge: true });
      showToast("Frecuencia de comedor actualizada con éxito.", "success");
    } catch (err) {
      console.error(err);
      showToast("Error al actualizar la frecuencia.", "error");
    }
  };

  const handleBulkUpdateFrecuencia = async (nuevaFrecuencia) => {
    const actionWord = nuevaFrecuencia === "fijo" ? "Suelen quedarse (Fijos)" : "No suelen quedarse (No Comedor)";
    if (!confirm(`¿Seguro que deseas cambiar la frecuencia de TODOS los alumnos especiales a ${actionWord}?`)) return;
    try {
      for (const student of roster) {
        const docRef = doc(db, "alumnos_especiales", student.id);
        await setDoc(docRef, { tipoHabitual: nuevaFrecuencia }, { merge: true });
      }
      showToast("Todos los alumnos alérgicos actualizados en lote.", "success");
    } catch (err) {
      console.error(err);
      showToast("Error al realizar la actualización en lote.", "error");
    }
  };

  const toggleAllergyFormTag = (tag) => {
    setNuevoAlumno(prev => {
      const act = prev.alergias.includes(tag) 
        ? prev.alergias.filter(a => a !== tag) 
        : [...prev.alergias, tag];
      return { ...prev, alergias: act };
    });
  };

  const handleToggleDay = (curso, dayNum) => {
    setFormActivitySchedule(prev => {
      const currentDays = prev[curso] || [];
      const newDays = currentDays.includes(dayNum)
        ? currentDays.filter(d => d !== dayNum)
        : [...currentDays, dayNum];
      
      const nextSchedule = { ...prev, [curso]: newDays };
      if (newDays.length === 0) {
        delete nextSchedule[curso];
      }
      return nextSchedule;
    });
  };

  const handleDeleteActivity = (activityId) => {
    if (!confirm("¿Seguro que deseas eliminar esta actividad?")) return;
    const nextActivities = (settings.actividades || []).filter(a => a.id !== activityId);
    onSave({
      ...settings,
      actividades: nextActivities
    });
    showToast("Actividad eliminada correctamente.", "info");
  };

  const handleSaveActivity = () => {
    if (!formActivityNombre.trim()) {
      alert("Por favor, introduce el nombre de la actividad.");
      return;
    }

    const stageCourses = formActivityEtapa === "Infantil" ? settings.cursosInfantil : settings.cursosPrimaria;
    const activeCursos = [];
    const finalSchedule = {};
    
    stageCourses.forEach(curso => {
      const days = formActivitySchedule[curso] || [];
      if (days.length > 0) {
        activeCursos.push(curso);
        finalSchedule[curso] = days.sort();
      }
    });

    if (activeCursos.length === 0) {
      alert("Debes programar al menos un día para algún curso.");
      return;
    }

    const activityId = editingActivity ? editingActivity.id : formActivityNombre.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");

    const newActivity = {
      id: activityId,
      nombre: formActivityNombre.trim(),
      etapa: formActivityEtapa,
      cursos: activeCursos,
      schedule: finalSchedule,
      icon: formActivityIcon
    };

    let nextActivities = [...(settings.actividades || [])];
    if (editingActivity) {
      nextActivities = nextActivities.map(a => a.id === editingActivity.id ? newActivity : a);
    } else {
      if (nextActivities.some(a => a.id === activityId)) {
        alert("Ya existe una actividad con un nombre similar. Por favor, elige otro.");
        return;
      }
      nextActivities.push(newActivity);
    }

    onSave({
      ...settings,
      actividades: nextActivities
    });

    setEditingActivity(null);
    setFormActivityNombre("");
    setFormActivityEtapa("Primaria");
    setFormActivityIcon("BookOpen");
    setFormActivitySchedule({});
    showToast("Actividad guardada correctamente.", "success");
  };

  const fijosCount = useMemo(() => roster.filter(s => s.tipoHabitual === "fijo").length, [roster]);
  const noComedorCount = useMemo(() => roster.filter(s => s.tipoHabitual === "no_comedor").length, [roster]);
  const infantilCount = useMemo(() => roster.filter(s => s.etapa === "Infantil").length, [roster]);
  const primariaCount = useMemo(() => roster.filter(s => s.etapa === "Primaria").length, [roster]);

  const filteredRoster = useMemo(() => {
    return roster.filter(s => {
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchesName = (s.nombre || "").toLowerCase().includes(term);
        const matchesNota = (s.nota || "").toLowerCase().includes(term);
        const matchesIndicaciones = (s.indicaciones || "").toLowerCase().includes(term);
        const matchesCurso = `${s.etapa} ${s.curso} ${s.letra}`.toLowerCase().includes(term);
        if (!matchesName && !matchesNota && !matchesIndicaciones && !matchesCurso) return false;
      }
      if (filterEtapa !== "all" && s.etapa !== filterEtapa) return false;
      if (filterPatron !== "all" && s.tipoHabitual !== filterPatron) return false;
      return true;
    }).sort((a, b) => {
      if (a.etapa !== b.etapa) return a.etapa.localeCompare(b.etapa);
      if (a.curso !== b.curso) return a.curso.localeCompare(b.curso);
      if (a.letra !== b.letra) return a.letra.localeCompare(b.letra);
      return (a.nombre || "").localeCompare(b.nombre || "");
    });
  }, [roster, searchTerm, filterEtapa, filterPatron]);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-md border border-slate-200/60 dark:border-slate-800 overflow-hidden animate-fade-in">
      <div className="bg-slate-50 dark:bg-slate-800 px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-4 justify-between items-center">
        <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base flex gap-2 items-center">
          <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400"/> Panel de Administración y Ajustes
        </h3>
        
        <div className="flex bg-slate-200 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 w-full sm:w-auto">
          <button 
            type="button"
            onClick={() => setSettingsTab("roster")} 
            className={`flex-1 sm:flex-none px-3.5 py-1 text-xs font-bold rounded transition-all flex items-center justify-center gap-1.5 ${settingsTab === "roster" ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800"}`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Alérgicos y Patrones ({roster.length})</span>
          </button>
          <button 
            type="button"
            onClick={() => setSettingsTab("general")} 
            className={`flex-1 sm:flex-none px-3.5 py-1 text-xs font-bold rounded transition-all ${settingsTab === "general" ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800"}`}
          >
            Ajustes Generales
          </button>
          <button 
            type="button"
            onClick={() => setSettingsTab("activities")} 
            className={`flex-1 sm:flex-none px-3.5 py-1 text-xs font-bold rounded transition-all ${settingsTab === "activities" ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800"}`}
          >
            Actividades Extra
          </button>
        </div>
      </div>
      
      {settingsTab === "general" && (
        <div className="p-6 space-y-6 text-sm">
          <div className="space-y-2">
            <label className="block font-bold text-slate-700 dark:text-slate-300">
              Límite Máximo del Deslizador (Slider):
            </label>
            <input 
              type="number" 
              value={maxComensales} 
              onChange={e => setMaxComensales(e.target.value)} 
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 dark:focus:ring-blue-950 font-medium text-slate-800 dark:text-slate-200"
              placeholder="35"
              min="5"
              max="100"
            />
            <p className="text-[10px] text-slate-400">Determina el valor máximo permitido al arrastrar el control de comensales fijos.</p>
          </div>

          <div className="space-y-2">
            <label className="block font-bold text-slate-700 dark:text-slate-300">
              Letras de las clases (Separadas por comas):
            </label>
            <input 
              type="text" 
              value={letrasInput} 
              onChange={e => setLetrasInput(e.target.value)} 
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 dark:focus:ring-blue-950 font-bold tracking-wider text-slate-800 dark:text-slate-200"
              placeholder="A, B, C"
            />
          </div>

          <div className="space-y-2">
            <label className="block font-bold text-slate-700 dark:text-slate-300">
              Cursos de Educación Infantil (Separados por comas):
            </label>
            <input 
              type="text" 
              value={cursosInfantilInput} 
              onChange={e => setCursosInfantilInput(e.target.value)} 
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 dark:focus:ring-blue-950 font-medium text-slate-800 dark:text-slate-200"
              placeholder="1º, 2º, 3º"
            />
          </div>

          <div className="space-y-2">
            <label className="block font-bold text-slate-700 dark:text-slate-300">
              Cursos de Educación Primaria (Separados por comas):
            </label>
            <input 
              type="text" 
              value={cursosPrimariaInput} 
              onChange={e => setCursosPrimariaInput(e.target.value)} 
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 dark:focus:ring-blue-950 font-medium text-slate-800 dark:text-slate-200"
              placeholder="1º, 2º, 3º, 4º, 5º, 6º"
            />
          </div>

          {/* Enlace al Menú del Mes */}
          <div className="bg-emerald-50/50 dark:bg-emerald-950/15 border border-emerald-200/80 dark:border-emerald-900/40 p-4 rounded-2xl space-y-3">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h4 className="font-bold text-slate-800 dark:text-slate-100 text-xs flex items-center gap-2">
                  <UtensilsCrossed className="w-4 h-4 text-emerald-600" /> Menú Escolar del Mes (Enlace / PDF)
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Enlace directo al documento o imagen del menú mensual alojado en Google Drive o la web.</p>
              </div>
              <a 
                href={menuUrlInput || "https://drive.google.com/file/d/1VJPKG-rAouCZ-VM1wiFigqdDh3iJ3S61/view?usp=drive_link"} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-1.5 shrink-0 active:scale-95"
              >
                <span>Probar Enlace</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <input 
              type="url" 
              value={menuUrlInput} 
              onChange={e => setMenuUrlInput(e.target.value)} 
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl outline-none text-xs font-mono text-slate-700 dark:text-slate-200"
              placeholder="https://drive.google.com/file/d/..."
            />
          </div>

          {/* Acceso a Gestión de Incidencias */}
          <div className="bg-amber-50/50 dark:bg-amber-950/15 border border-amber-200/80 dark:border-amber-900/40 p-4 rounded-2xl space-y-3">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h4 className="font-bold text-slate-800 dark:text-slate-100 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" /> Gestión de Incidencias en el Comedor
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Accede al portal oficial para registrar, consultar y gestionar incidencias del comedor.</p>
              </div>
              <a 
                href={incidenciasUrlInput || "https://comedorcsb-incidencias.vercel.app/"} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-1.5 shrink-0 active:scale-95"
              >
                <span>Abrir Incidencias</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <input 
              type="url" 
              value={incidenciasUrlInput} 
              onChange={e => setIncidenciasUrlInput(e.target.value)} 
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 rounded-xl outline-none text-xs font-mono text-slate-700 dark:text-slate-200"
              placeholder="https://comedorcsb-incidencias.vercel.app/"
            />
          </div>

          <button 
            type="button"
            onClick={handleSaveGeneral} 
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl shadow-md transition-all active:scale-95"
          >
            Guardar Ajustes Generales
          </button>
        </div>
      )}

      {settingsTab === "roster" && (
        <div className="p-6 space-y-6 text-sm">
          {/* Tarjeta Explicativa de Patrones */}
          <div className="bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-900/50 p-4 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-indigo-600 text-white rounded-xl shrink-0 mt-0.5 shadow-sm">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-1.5">
                  <span>Gestión de Alérgicos y Patrones de Asistencia</span>
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                  Configura las alergias/dietas médicas y el <strong>patrón predeterminado</strong> con el que cada alumno asiste al comedor escolar:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 text-xs">
                  <div className="flex items-start gap-1.5 bg-white/80 dark:bg-slate-800/80 px-2.5 py-1.5 rounded-lg border border-indigo-100 dark:border-slate-700">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0">🟢 Suele quedarse (Fijo):</span>
                    <span className="text-slate-600 dark:text-slate-300">Come habitualmente. Al pasar lista, aparece seleccionado en <strong>Comedor</strong>.</span>
                  </div>
                  <div className="flex items-start gap-1.5 bg-white/80 dark:bg-slate-800/80 px-2.5 py-1.5 rounded-lg border border-indigo-100 dark:border-slate-700">
                    <span className="font-bold text-slate-500 dark:text-slate-400 shrink-0">⚪ No suele quedarse:</span>
                    <span className="text-slate-600 dark:text-slate-300">No suele comer o viene días sueltos. Al pasar lista, aparece en <strong>Falta</strong>.</span>
                  </div>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(prev => !prev)}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shrink-0 shadow-sm transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddForm ? "Cerrar Formulario" : "Añadir Alumno"}</span>
            </button>
          </div>

          {/* Contadores Estadísticos */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
            <div className="bg-slate-50 dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <span className="block text-[10px] font-bold uppercase text-slate-400">Total Alumnos</span>
              <span className="text-lg font-black text-slate-800 dark:text-slate-100">{roster.length}</span>
            </div>
            <div className="bg-emerald-50/50 dark:bg-emerald-950/20 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800">
              <span className="block text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">🟢 Fijos</span>
              <span className="text-lg font-black text-emerald-700 dark:text-emerald-300">{fijosCount}</span>
            </div>
            <div className="bg-slate-100/70 dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">⚪ No Comedor</span>
              <span className="text-lg font-black text-slate-700 dark:text-slate-200">{noComedorCount}</span>
            </div>
            <div className="bg-pink-50/50 dark:bg-pink-950/20 p-2.5 rounded-xl border border-pink-200 dark:border-pink-800">
              <span className="block text-[10px] font-bold uppercase text-pink-600 dark:text-pink-400">Infantil</span>
              <span className="text-lg font-black text-pink-700 dark:text-pink-300">{infantilCount}</span>
            </div>
            <div className="bg-blue-50/50 dark:bg-blue-950/20 p-2.5 rounded-xl border border-blue-200 dark:border-blue-800">
              <span className="block text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400">Primaria</span>
              <span className="text-lg font-black text-blue-700 dark:text-blue-300">{primariaCount}</span>
            </div>
          </div>

          {/* Formulario Añadir Estudiante (Desplegable) */}
          {showAddForm && (
            <div className="bg-slate-50 dark:bg-slate-800/45 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800 space-y-3 animate-fade-in">
              <h4 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 text-sm">
                <Plus className="w-4 h-4 text-blue-500"/> Añadir Estudiante al Roster de Alergias
              </h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Nombre Completo</label>
                  <input 
                    type="text" 
                    value={nuevoAlumno.nombre} 
                    onChange={e => setNuevoAlumno(prev => ({ ...prev, nombre: e.target.value }))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-800 dark:text-slate-100 font-semibold"
                    placeholder="Ej: Sofía García"
                  />
                </div>
                
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Etapa</label>
                    <select 
                      value={nuevoAlumno.etapa} 
                      onChange={e => setNuevoAlumno(prev => ({ ...prev, etapa: e.target.value }))}
                      className="w-full px-2 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-800 dark:text-slate-100"
                    >
                      <option value="Infantil">Infantil</option>
                      <option value="Primaria">Primaria</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Curso</label>
                    <select 
                      value={nuevoAlumno.curso} 
                      onChange={e => setNuevoAlumno(prev => ({ ...prev, curso: e.target.value }))}
                      className="w-full px-2 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-800 dark:text-slate-100"
                    >
                      {cursosFormInput.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Letra</label>
                    <select 
                      value={nuevoAlumno.letra} 
                      onChange={e => setNuevoAlumno(prev => ({ ...prev, letra: e.target.value }))}
                      className="w-full px-2 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-800 dark:text-slate-100"
                    >
                      {settings.letras.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Alergias Comunes</span>
                <div className="flex flex-wrap gap-1.5">
                  {["Gluten", "Lactosa", "Huevo", "Frutos Secos", "Pescado", "Legumbres", "PLV"].map(tag => {
                    const active = nuevoAlumno.alergias.includes(tag);
                    return (
                      <button 
                        key={tag} 
                        type="button" 
                        onClick={() => toggleAllergyFormTag(tag)}
                        className={`text-[10.5px] px-2.5 py-1 rounded-full font-semibold border transition-all ${
                          active 
                            ? "bg-blue-600 border-blue-600 text-white shadow-sm" 
                            : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Otra Alergia / Detalle</label>
                  <input 
                    type="text" 
                    placeholder="Detalle de alergia..." 
                    value={nuevoAlumno.nota}
                    onChange={e => setNuevoAlumno(prev => ({ ...prev, nota: e.target.value }))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-800 dark:text-slate-100 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Teléfono Contacto</label>
                  <input 
                    type="text" 
                    placeholder="Ej: 612345678" 
                    value={nuevoAlumno.telefono || ""}
                    onChange={e => setNuevoAlumno(prev => ({ ...prev, telefono: e.target.value }))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-800 dark:text-slate-100 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Patrón Habitual de Asistencia</label>
                  <select 
                    value={nuevoAlumno.tipoHabitual || "no_comedor"} 
                    onChange={e => setNuevoAlumno(prev => ({ ...prev, tipoHabitual: e.target.value }))}
                    className="w-full px-2.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-800 dark:text-slate-100 text-xs font-bold cursor-pointer"
                  >
                    <option value="fijo">🟢 Suele quedarse (Fijo - En comedor por defecto)</option>
                    <option value="no_comedor">⚪ No suele quedarse (En falta por defecto)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Medicación / Urgencias</label>
                  <input 
                    type="text" 
                    placeholder="Ej: Adrenalina autoinyectable en secretaría..." 
                    value={nuevoAlumno.medicacion || ""}
                    onChange={e => setNuevoAlumno(prev => ({ ...prev, medicacion: e.target.value }))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-800 dark:text-slate-100 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Indicaciones Operativas</label>
                  <input 
                    type="text" 
                    placeholder="Ej: Cuidado estricto con trazas de huevo..." 
                    value={nuevoAlumno.indicaciones || ""}
                    onChange={e => setNuevoAlumno(prev => ({ ...prev, indicaciones: e.target.value }))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-800 dark:text-slate-100 text-xs"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <label className="flex gap-2 items-center text-xs font-bold text-slate-600 dark:text-slate-400 cursor-pointer bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 select-none">
                  <input 
                    type="checkbox" 
                    className="w-4 h-4 accent-green-600 rounded" 
                    checked={nuevoAlumno.dietaBlanda} 
                    onChange={e => setNuevoAlumno(prev => ({ ...prev, dietaBlanda: e.target.checked }))}
                  /> 
                  <span>Dieta Blanda permanente</span>
                </label>

                <div className="flex gap-2">
                  <button 
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="py-2 px-4 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-xl text-xs transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="button"
                    onClick={handleAddAlumnoRoster}
                    className="py-2.5 px-6 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition-all text-xs uppercase tracking-wide"
                  >
                    Guardar Estudiante
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Búsqueda y Filtros de Alumnos */}
          <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 space-y-2">
            <div className="flex flex-col sm:flex-row gap-2 items-center justify-between">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar por nombre, curso o alergia..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-7 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none text-slate-800 dark:text-slate-100"
                />
                {searchTerm && (
                  <button onClick={() => setSearchTerm("")} className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                {/* Filtro Etapa */}
                <div className="flex bg-slate-200/80 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setFilterEtapa("all")}
                    className={`px-2.5 py-1 rounded-md transition-all ${filterEtapa === "all" ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs" : "text-slate-500"}`}
                  >
                    Todas
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterEtapa("Infantil")}
                    className={`px-2.5 py-1 rounded-md transition-all ${filterEtapa === "Infantil" ? "bg-white dark:bg-slate-700 text-pink-600 dark:text-pink-400 shadow-xs" : "text-slate-500"}`}
                  >
                    Infantil
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterEtapa("Primaria")}
                    className={`px-2.5 py-1 rounded-md transition-all ${filterEtapa === "Primaria" ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs" : "text-slate-500"}`}
                  >
                    Primaria
                  </button>
                </div>

                {/* Filtro Patrón */}
                <div className="flex bg-slate-200/80 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setFilterPatron("all")}
                    className={`px-2.5 py-1 rounded-md transition-all ${filterPatron === "all" ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-xs" : "text-slate-500"}`}
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterPatron("fijo")}
                    className={`px-2.5 py-1 rounded-md transition-all ${filterPatron === "fijo" ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs" : "text-slate-500"}`}
                  >
                    🟢 Fijos
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterPatron("no_comedor")}
                    className={`px-2.5 py-1 rounded-md transition-all ${filterPatron === "no_comedor" ? "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 shadow-xs" : "text-slate-500"}`}
                  >
                    ⚪ No Comedor
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Modal / Panel de Edición de Alumno */}
          {editingStudent && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base flex items-center gap-2">
                    <Edit3 className="w-5 h-5 text-indigo-600" /> Editar Ficha y Patrón del Alumno
                  </h3>
                  <button 
                    type="button"
                    onClick={() => setEditingStudent(null)} 
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    aria-label="Cerrar modal de edición"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Nombre Completo</label>
                    <input 
                      type="text" 
                      value={editingStudent.nombre} 
                      onChange={e => setEditingStudent({ ...editingStudent, nombre: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-xl font-bold text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Etapa</label>
                      <select 
                        value={editingStudent.etapa} 
                        onChange={e => setEditingStudent({ ...editingStudent, etapa: e.target.value })}
                        className="w-full px-2 py-2 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                      >
                        <option value="Infantil">Infantil</option>
                        <option value="Primaria">Primaria</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Curso</label>
                      <input 
                        type="text" 
                        value={editingStudent.curso} 
                        onChange={e => setEditingStudent({ ...editingStudent, curso: e.target.value })}
                        className="w-full px-2 py-2 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Letra</label>
                      <input 
                        type="text" 
                        value={editingStudent.letra} 
                        onChange={e => setEditingStudent({ ...editingStudent, letra: e.target.value })}
                        className="w-full px-2 py-2 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Alergias / Intolerancias / Restricción</label>
                    <input 
                      type="text" 
                      value={editingStudent.nota || ""} 
                      onChange={e => setEditingStudent({ ...editingStudent, nota: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Teléfono Contacto</label>
                      <input 
                        type="text" 
                        value={editingStudent.telefono || ""} 
                        onChange={e => setEditingStudent({ ...editingStudent, telefono: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                        placeholder="Teléfono padres"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Patrón Habitual de Asistencia</label>
                      <select 
                        value={editingStudent.tipoHabitual || "no_comedor"} 
                        onChange={e => setEditingStudent({ ...editingStudent, tipoHabitual: e.target.value })}
                        className="w-full px-2 py-2 bg-slate-50 dark:bg-slate-800 border rounded-xl font-bold"
                      >
                        <option value="fijo">🟢 Suele quedarse (Fijo - Por defecto en Comedor)</option>
                        <option value="no_comedor">⚪ No suele quedarse (Por defecto en Falta)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Medicación / Urgencias</label>
                    <input 
                      type="text" 
                      value={editingStudent.medicacion || ""} 
                      onChange={e => setEditingStudent({ ...editingStudent, medicacion: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">Indicaciones Operativas</label>
                    <input 
                      type="text" 
                      value={editingStudent.indicaciones || ""} 
                      onChange={e => setEditingStudent({ ...editingStudent, indicaciones: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                    />
                  </div>

                  <label className="flex gap-2 items-center text-xs font-bold text-slate-600 dark:text-slate-400 cursor-pointer bg-slate-50 dark:bg-slate-800 p-2.5 rounded-xl border">
                    <input 
                      type="checkbox" 
                      className="w-4 h-4 accent-green-600 rounded" 
                      checked={Boolean(editingStudent.dietaBlanda)} 
                      onChange={e => setEditingStudent({ ...editingStudent, dietaBlanda: e.target.checked })}
                    /> 
                    <span>Dieta Blanda permanente</span>
                  </label>
                </div>

                <div className="flex gap-2 pt-2">
                  <button 
                    type="button"
                    onClick={() => setEditingStudent(null)} 
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold rounded-xl text-xs"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="button"
                    onClick={handleSaveEditAlumno} 
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-md"
                  >
                    Guardar Cambios
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Listado de Estudiantes */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
              <span className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Alumnos Mostrados ({filteredRoster.length} de {roster.length})
              </span>
              {roster.length > 0 && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleBulkUpdateFrecuencia("fijo")}
                    className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold rounded-lg transition-colors border border-emerald-200 dark:border-emerald-800 flex items-center gap-1"
                  >
                    <span>Fijos Todos</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkUpdateFrecuencia("no_comedor")}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-bold rounded-lg transition-colors border border-slate-200 dark:border-slate-700 flex items-center gap-1"
                  >
                    <span>No Comedor Todos</span>
                  </button>
                </div>
              )}
            </div>
            
            {filteredRoster.length === 0 ? (
              <div className="p-8 text-center text-slate-400 italic bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                {roster.length === 0 ? "No hay alumnos alérgicos registrados. Añade uno con el formulario superior." : "No se han encontrado alumnos con los filtros o término de búsqueda actual."}
              </div>
            ) : (
              <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900">
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredRoster.map(student => (
                    <div key={student.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 flex-wrap">
                          <span className="text-sm">{student.nombre}</span>
                          <span className={`text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-md ${student.etapa === 'Infantil' ? 'bg-pink-100 text-pink-700 dark:bg-pink-950/40 dark:text-pink-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400'}`}>
                            {student.etapa} {student.curso}-{student.letra}
                          </span>
                          {student.dietaBlanda && (
                            <span className="bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 rounded text-[9px] uppercase font-black">Blanda</span>
                          )}

                          {/* Botón de Alternar Patrón Directo */}
                          <button
                            type="button"
                            onClick={() => handleUpdateAlumnoRosterFrecuencia(student.id, student.tipoHabitual === 'no_comedor' ? 'fijo' : 'no_comedor')}
                            className={`text-[11px] font-bold px-2.5 py-1 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer border active:scale-95 ${
                              student.tipoHabitual === 'fijo' 
                                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800' 
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                            }`}
                            title="Haz clic para alternar el patrón de asistencia habitual"
                          >
                            <span className={`w-2 h-2 rounded-full ${student.tipoHabitual === 'fijo' ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                            <span>{student.tipoHabitual === 'fijo' ? '🟢 Suele quedarse (Fijo)' : '⚪ No suele quedarse'}</span>
                            <span className="text-[10px] text-slate-400 ml-0.5">🔄</span>
                          </button>
                        </div>
                        
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1">
                          {student.nota || "Sin notas de alérgenos"}
                        </div>

                        {(student.telefono || student.medicacion || student.indicaciones) && (
                          <div className="flex flex-wrap gap-2 text-[10px] text-slate-500 dark:text-slate-400 mt-1.5">
                            {student.telefono && (
                              <span className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded font-bold">
                                📞 {student.telefono}
                              </span>
                            )}
                            {student.medicacion && (
                              <span className="bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 rounded font-bold">
                                💊 {student.medicacion}
                              </span>
                            )}
                            {student.indicaciones && (
                              <span className="bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 px-1.5 py-0.5 rounded font-semibold italic">
                                ℹ️ {student.indicaciones}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        <button 
                          type="button"
                          onClick={() => setEditingStudent(student)}
                          className="px-2.5 py-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 rounded-lg transition-colors border border-indigo-200 dark:border-indigo-800 flex items-center gap-1 text-xs font-bold"
                          title="Editar Ficha"
                          aria-label={`Editar ficha de ${student.nombre}`}
                        >
                          <Edit3 className="w-3.5 h-3.5"/>
                          <span>Editar</span>
                        </button>
                        <button 
                          type="button"
                          onClick={() => handleDeleteAlumnoRoster(student.id)}
                          className="p-1.5 hover:bg-red-50 dark:hover:bg-red-950/20 text-slate-400 hover:text-red-600 rounded-lg transition-colors"
                          title="Eliminar de la Base de Datos"
                          aria-label={`Eliminar a ${student.nombre}`}
                        >
                          <Trash2 className="w-4 h-4"/>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {settingsTab === "activities" && (
        /* PANEL GESTIÓN ACTIVIDADES EXTRA */
        <div className="p-6 space-y-6 text-sm">
          {/* Formulario Añadir/Editar Actividad Extra */}
          <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800 space-y-4">
            <h4 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 text-sm">
              {editingActivity ? <Edit3 className="w-4 h-4 text-blue-500"/> : <Plus className="w-4 h-4 text-blue-500"/>}
              <span>{editingActivity ? `Editar Actividad: ${editingActivity.nombre}` : "Crear Nueva Actividad Extra"}</span>
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Nombre de la Actividad</label>
                <input 
                  type="text" 
                  value={formActivityNombre} 
                  onChange={e => setFormActivityNombre(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-800 dark:text-slate-100 font-bold"
                  placeholder="Ej: Ajedrez, Teatro"
                />
              </div>
              
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Etapa Escolar</label>
                <select 
                  value={formActivityEtapa} 
                  onChange={e => {
                    setFormActivityEtapa(e.target.value);
                    setFormActivitySchedule({}); // Resetear schedule al cambiar etapa
                  }}
                  className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-800 dark:text-slate-100"
                >
                  <option value="Infantil">Infantil</option>
                  <option value="Primaria">Primaria</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Icono Visual</label>
                <select 
                  value={formActivityIcon} 
                  onChange={e => setFormActivityIcon(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-800 dark:text-slate-100"
                >
                  <option value="BookOpen">📖 Libro Abierto (Catequesis)</option>
                  <option value="Bot">🤖 Robot (Robótica)</option>
                  <option value="Activity">⚡ Rayo / Deporte</option>
                  <option value="Award">🏆 Copa / Logros</option>
                  <option value="Music">🎵 Nota Musical</option>
                  <option value="Smile">😊 Carita Sonriente</option>
                  <option value="Bookmark">🔖 Marcapáginas</option>
                </select>
              </div>
            </div>

            {/* Selector de Días por Curso */}
            <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
              <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Planificación de Días por Curso</span>
              <p className="text-[10px] text-slate-400">Selecciona los días de la semana en los que esta actividad se imparte para cada curso.</p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {(formActivityEtapa === "Infantil" ? settings.cursosInfantil : settings.cursosPrimaria).map(curso => {
                  const selectedDays = formActivitySchedule[curso] || [];
                  return (
                    <div key={curso} className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                      <span className="font-bold text-slate-700 dark:text-slate-200 text-xs block">{curso} {formActivityEtapa}</span>
                      <div className="flex gap-1 justify-between">
                        {[
                          { val: 1, label: "L" },
                          { val: 2, label: "M" },
                          { val: 3, label: "X" },
                          { val: 4, label: "J" },
                          { val: 5, label: "V" }
                        ].map(day => {
                          const active = selectedDays.includes(day.val);
                          return (
                            <button
                              key={day.val}
                              type="button"
                              onClick={() => handleToggleDay(curso, day.val)}
                              className={`w-7 h-7 rounded-lg text-xs font-black border transition-all ${
                                active
                                  ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                                  : "bg-slate-50/60 dark:bg-slate-800 border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-300"
                              }`}
                            >
                              {day.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              {editingActivity && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingActivity(null);
                    setFormActivityNombre("");
                    setFormActivityEtapa("Primaria");
                    setFormActivityIcon("BookOpen");
                    setFormActivitySchedule({});
                  }}
                  className="flex-1 py-2.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl transition-all text-xs uppercase tracking-wide"
                >
                  Cancelar Edición
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveActivity}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition-all text-xs uppercase tracking-wide"
              >
                {editingActivity ? "Guardar Cambios de Actividad" : "Crear Nueva Actividad"}
              </button>
            </div>
          </div>

          {/* Listado de Actividades Registradas */}
          <div className="space-y-3">
            <span className="block text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Actividades Registradas ({(settings.actividades || []).length})</span>
            
            {(settings.actividades || []).length === 0 ? (
              <div className="p-8 text-center text-slate-400 italic">No hay actividades extra configuradas. Crea una con el formulario de arriba.</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(settings.actividades || []).map(act => {
                  const IconComp = LucideReact[act.icon] || BookOpen;
                  return (
                    <div key={act.id} className="bg-slate-50/40 dark:bg-slate-800/20 border border-slate-200/60 dark:border-slate-800 p-4 rounded-2xl flex justify-between items-start interactive-card text-left">
                      <div className="space-y-1.5 text-xs text-left w-full">
                        <div className="flex items-center gap-2">
                          <span className="p-2 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-xl">
                            <IconComp className="w-4 h-4"/>
                          </span>
                          <div>
                            <h5 className="font-bold text-slate-800 dark:text-slate-100 text-sm">{act.nombre}</h5>
                            <span className="text-[9px] bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400 px-2 py-0.2 rounded font-extrabold uppercase">{act.etapa}</span>
                          </div>
                        </div>
                        
                        <div className="space-y-1 pl-1 pt-1">
                          <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Planificación semanal:</span>
                          {Object.entries(act.schedule || {}).map(([curso, days]) => {
                            const dayLabels = days.map(d => {
                              if (d === 1) return "Lunes";
                              if (d === 2) return "Martes";
                              if (d === 3) return "Miércoles";
                              if (d === 4) return "Jueves";
                              if (d === 5) return "Viernes";
                              return "";
                            }).join(", ");
                            return (
                              <div key={curso} className="text-slate-600 dark:text-slate-300">
                                <strong>{curso}</strong>: {dayLabels}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingActivity(act);
                            setFormActivityNombre(act.nombre);
                            setFormActivityEtapa(act.etapa);
                            setFormActivityIcon(act.icon);
                            setFormActivitySchedule(act.schedule || {});
                          }}
                          className="p-2 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-slate-400 hover:text-blue-600 rounded-xl transition-colors"
                          title="Editar Actividad"
                        >
                          <Edit3 className="w-4 h-4"/>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteActivity(act.id)}
                          className="p-2 hover:bg-red-50/10 dark:hover:bg-red-950/20 text-slate-400 hover:text-red-600 rounded-xl transition-colors"
                          title="Eliminar Actividad"
                        >
                          <Trash2 className="w-4 h-4"/>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Inicializar la aplicación React en el DOM
const rootEl = document.getElementById("app-root");
if (rootEl) {
  const root = ReactDOM.createRoot(rootEl);
  root.render(<App />);
}
