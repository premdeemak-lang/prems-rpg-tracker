import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { 
  CheckCircle2, Circle, Calendar, Trophy, AlertCircle, 
  Clock, Sparkles, Brain, GraduationCap, Loader2, 
  Plus, ChevronRight, Swords, Star, Target, TrendingUp, Cloud, 
  Share2, Copy, UserPlus, Wand2, ShieldCheck, Zap, Send, MessageSquare, Flame, X, ChevronDown, ListTodo, Edit3, ArrowUpCircle, Mail, MessageCircle, Info, Camera, Gift, RefreshCw, Database
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { getFirestore, doc, setDoc, onSnapshot } from 'firebase/firestore';

const App = () => {
  // --- Core States ---
  const [currentTime, setCurrentTime] = useState(new Date());
  const [view, setView] = useState('daily');
  const [completedTasks, setCompletedTasks] = useState({});
  const [completedSubtasks, setCompletedSubtasks] = useState({});
  const [customTasks, setCustomTasks] = useState([]);
  const [charData, setCharData] = useState(null); 
  const [isCreating, setIsCreating] = useState(false);
  const [syncing, setSyncing] = useState(true);
  const [user, setUser] = useState(null);
  const [loadError, setLoadError] = useState(null); // เพิ่มตัวแปรเช็ค Error
  
  // --- Onboarding States ---
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [formName, setFormName] = useState('');
  const [formProfession, setFormProfession] = useState('');
  const [formGoal, setFormGoal] = useState('');
  const [formWeakness, setFormWeakness] = useState('');
  const [analyzedClass, setAnalyzedClass] = useState(null);
  const [isAnalyzingData, setIsAnalyzingData] = useState(false);
  const [userStory, setUserStory] = useState('');
  const [isGeneratingQuests, setIsGeneratingQuests] = useState(false);
  const [generatedQuests, setGeneratedQuests] = useState([]);
  
  // --- UI States ---
  const [showEvolutionModal, setShowEvolutionModal] = useState(false);
  const [evolutionOptions, setEvolutionOptions] = useState([]);
  const [isGeneratingEvolutions, setIsGeneratingEvolutions] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showRecapModal, setShowRecapModal] = useState(false);
  const [recapText, setRecapText] = useState('');
  const [isGeneratingRecap, setIsGeneratingRecap] = useState(false);

  // --- Quest States ---
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [isAddingQuest, setIsAddingQuest] = useState(false);
  const [selectedQuest, setSelectedQuest] = useState(null);
  const [questAiAdvice, setQuestAiAdvice] = useState('');
  const [isGettingQuestAdvice, setIsGettingQuestAdvice] = useState(false);
  const [questChatInput, setQuestChatInput] = useState('');
  
  // --- AI Chat States ---
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  
  const chatEndRef = useRef(null);

  // --- Configuration ---
  const apiKey = "AIzaSyDso4218_INJ-Ot85n5L0BH5u5NlPSDHJY";
  const firebaseConfig = {
    apiKey: "AIzaSyBScebX_sjcbYFqLCiDCGr7-4F23-k6DG0",
    authDomain: "prems-rpg-tracker.firebaseapp.com",
    projectId: "prems-rpg-tracker",
    storageBucket: "prems-rpg-tracker.firebasestorage.app",
    messagingSenderId: "533302428735",
    appId: "1:533302428735:web:483711df0ffb28c7f2a48a"
  };

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const appId = 'prem-rpg-tracker-main';

  // --- Auth & Data Fetching ---
  useEffect(() => {
    const initAuth = async () => {
      try {
        await signInAnonymously(auth);
      } catch (err) { 
        console.error("Auth error", err);
        setLoadError("ไม่สามารถเชื่อมต่อระบบ Auth ได้ (ลองเช็คว่าเปิด Anonymous Log-in ใน Firebase Console หรือยัง?)");
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, [auth]);

  useEffect(() => {
    if (!user) return;
    
    setSyncing(true);
    setLoadError(null);
    const userDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'progress', 'main');
    
    const unsubscribe = onSnapshot(userDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setCompletedTasks(data.completedTasks || {});
        setCompletedSubtasks(data.completedSubtasks || {});
        setCustomTasks(data.customTasks || []);
        setCharData(data.charData || null);
        setIsCreating(false);
      } else { 
        setIsCreating(true);
      }
      setSyncing(false);
    }, (err) => {
      console.error("Firestore error", err);
      setLoadError("เข้าถึงฐานข้อมูลไม่ได้ (ลองเช็คว่าสร้าง Cloud Firestore และตั้งค่า Rules เป็น Test Mode หรือยัง?)");
      setSyncing(false);
    });
    return () => unsubscribe();
  }, [user, db, appId]);

  const saveData = useCallback(async (newCompleted, newSubCompleted, newCustom, newCharData) => {
    if (!user) return;
    try {
      const userDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'progress', 'main');
      await setDoc(userDocRef, {
        completedTasks: newCompleted,
        completedSubtasks: newSubCompleted,
        customTasks: newCustom,
        charData: newCharData || charData,
        lastUpdated: new Date().toISOString()
      }, { merge: true });
    } catch (err) { console.error("Save error", err); }
  }, [user, db, appId, charData]);

  const checkAndReset = useCallback((now) => {
    if (!charData) return;
    const newCompleted = { ...completedTasks };
    const newSubCompleted = { ...completedSubtasks };
    let changed = false;
    
    Object.keys(newCompleted).forEach(taskId => {
      const taskDate = new Date(newCompleted[taskId]);
      const task = customTasks.find(t => t.id === taskId);
      if (!task) return;
      if ((task.type === 'daily' && now.getDate() !== taskDate.getDate()) ||
          (task.type === 'monthly' && now.getMonth() !== taskDate.getMonth()) ||
          (task.type === 'yearly' && now.getFullYear() !== taskDate.getFullYear())) { 
        delete newCompleted[taskId]; 
        if (task.subtasks) {
          task.subtasks.forEach(st => { delete newSubCompleted[st.id]; });
        }
        changed = true; 
      }
    });

    if (changed) { 
      setCompletedTasks(newCompleted); 
      setCompletedSubtasks(newSubCompleted);
      saveData(newCompleted, newSubCompleted, customTasks, charData); 
    }
  }, [completedTasks, completedSubtasks, customTasks, charData, saveData]);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now);
      if (!syncing && !isCreating) checkAndReset(now);
    }, 1000);
    return () => clearInterval(timer);
  }, [checkAndReset, syncing, isCreating]);

  const stats = useMemo(() => {
    const base = { VOCAL: 10, PERF: 10, VIT: 10, DISC: 10, CHARM: 10, INT: 10, AI: 5, EQ: 5 };
    if (charData?.bonus) {
      Object.keys(charData.bonus).forEach(k => { if(base[k] !== undefined) base[k] += charData.bonus[k]; });
    }
    const s = { ...base, EXP: charData?.bonusExp || 0 }; 
    Object.keys(completedTasks).forEach(id => {
      const t = customTasks.find(x => x.id === id);
      if (t) { s[t.category] = (s[t.category] || 0) + 5; s.EXP += 25; }
    });
    return s;
  }, [completedTasks, customTasks, charData]);

  const avgLv = useMemo(() => {
    const keys = ['VOCAL', 'PERF', 'VIT', 'DISC', 'CHARM', 'INT', 'AI', 'EQ'];
    return (keys.reduce((a, k) => a + stats[k], 0) / keys.length).toFixed(1);
  }, [stats]);

  const callGemini = async (prompt, systemPrompt, useJson = false) => {
    let payload = { contents: [{ parts: [{ text: prompt }] }], systemInstruction: { parts: [{ text: systemPrompt }] } };
    if (useJson) payload.generationConfig = { responseMimeType: "application/json" };
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text;
  };

  const handleNextStep1 = () => setOnboardingStep(2);

  const analyzeClassWithAI = async () => {
    setIsAnalyzingData(true);
    const prompt = `Name: ${formName}, Profession: ${formProfession}, Goal: ${formGoal}, Weakness: ${formWeakness}`;
    const sysPrompt = `วิเคราะห์ผู้เล่น สร้างคลาส RPG JSON: {"className": "คลาสเท่ๆ ภาษาอังกฤษ", "description": "คำอธิบายสั้นๆ ภาษาไทย", "bonus": {"VOCAL":0, "PERF":0, "VIT":0, "DISC":0, "CHARM":0, "INT":0, "AI":0, "EQ":0}} (แต้มรวม 30)`;
    try {
      const resultText = await callGemini(prompt, sysPrompt, true);
      setAnalyzedClass(JSON.parse(resultText));
    } catch (e) { setAnalyzedClass({ className: "Versatile Explorer", description: "นักสำรวจผู้พร้อมเรียนรู้ทุกสิ่ง", bonus: { VOCAL: 0, PERF: 0, VIT: 5, DISC: 5, CHARM: 5, INT: 5, AI: 5, EQ: 5 } }); }
    setOnboardingStep(3); setIsAnalyzingData(false);
  };

  const generateQuestsFromStory = async () => {
    if (!userStory.trim()) return;
    setIsGeneratingQuests(true);
    const prompt = `พฤติกรรมปัจจุบัน: "${userStory}"\nเป้าหมาย: ${formGoal}, จุดอ่อน: ${formWeakness}`;
    const sysPrompt = `คุณคือโค้ช Micro-habits. สร้าง 3 Micro-habits (พฤติกรรมยิบย่อยที่เจาะจงชัดเจน ทำได้ง่าย) คืนค่า JSON:
    {"quests": [ { "category": "(VOCAL/PERF/VIT/DISC/CHARM/INT/AI/EQ)", "title": "ชื่อ Micro-habit", "desc": "เหตุผลสั้นๆ", "subtasks": ["ขั้นตอนย่อย"] } ]}`;
    try {
      const resultText = await callGemini(prompt, sysPrompt, true);
      const parsed = JSON.parse(resultText);
      if (parsed.quests) {
        const newQuests = parsed.quests.map((q, i) => ({
          id: `onb-${Date.now()}-${i}`, type: 'daily', category: q.category || 'DISC', title: q.title, desc: q.desc,
          subtasks: (q.subtasks || []).map((st, j) => ({ id: `onbst-${Date.now()}-${i}-${j}`, title: st }))
        }));
        setGeneratedQuests(newQuests); setOnboardingStep(4);
      }
    } catch (e) { setOnboardingStep(4); }
    setIsGeneratingQuests(false);
  };

  const completeOnboarding = async () => {
    const finalData = { 
      name: formName, profession: formProfession, goal: formGoal, weakness: formWeakness, 
      starterClass: analyzedClass.className, classDesc: analyzedClass.description, bonus: analyzedClass.bonus, bonusExp: 0, classTier: 1 
    };
    setCharData(finalData); setCustomTasks(generatedQuests); setIsCreating(false);
    await saveData({}, {}, generatedQuests, finalData);
  };

  const addNewQuestWithAI = async () => {
    if (!newTaskTitle.trim()) return;
    setIsAddingQuest(true);
    const prompt = `เรื่องที่อยากทำ: "${newTaskTitle}"`;
    const sysPrompt = `แปลงเป้าหมายเป็น Micro-habit JSON: {"category": "VOCAL/PERF/VIT/DISC/CHARM/INT/AI/EQ", "title": "ชื่อ", "desc": "อธิบาย", "subtasks": ["ย่อย"]}`;
    try {
      const result = await callGemini(prompt, sysPrompt, true);
      const p = JSON.parse(result);
      const nt = { id: `c-${Date.now()}`, type: view, category: p.category, title: p.title, desc: p.desc, subtasks: (p.subtasks||[]).map((s,i)=>({id:`cst-${Date.now()}-${i}`, title:s})) };
      const nList = [...customTasks, nt];
      setCustomTasks(nList); setNewTaskTitle(''); await saveData(completedTasks, completedSubtasks, nList, charData);
    } catch (e) {}
    setIsAddingQuest(false);
  };

  const toggleMainTask = async (taskId) => {
    const newMap = { ...completedTasks };
    if (newMap[taskId]) delete newMap[taskId];
    else newMap[taskId] = new Date().toISOString();
    setCompletedTasks(newMap);
    await saveData(newMap, completedSubtasks, customTasks, charData);
  };

  // --- UI Components ---

  const customStyles = `
    @keyframes iosPop { 0% { opacity: 0; transform: scale(0.95); } 100% { opacity: 1; transform: scale(1); } }
    .ios-pop { animation: iosPop 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    .ios-active-scale:active { transform: scale(0.96); transition: 0.1s; }
  `;

  if (loadError) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center p-6 text-slate-100 font-sans">
        <style dangerouslySetInnerHTML={{__html: customStyles}} />
        <div className="max-w-md w-full bg-red-500/10 border border-red-500/30 rounded-[2.5rem] p-8 text-center ios-pop">
          <AlertCircle size={48} className="text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-black text-white uppercase mb-2">เกมติดบั๊กว่ะเพื่อน!</h2>
          <p className="text-red-200/80 text-sm mb-6 leading-relaxed">{loadError}</p>
          <div className="space-y-2">
            <button onClick={() => window.location.reload()} className="w-full bg-white text-black font-black py-3 rounded-2xl flex items-center justify-center gap-2 ios-active-scale">
              <RefreshCw size={18}/> รีเฟรชหน้าเว็บ
            </button>
            <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest mt-4">Tip: ลองเปิด Console (F12) เพื่อดูรายละเอียด Error</p>
          </div>
        </div>
      </div>
    );
  }

  if (syncing) {
    return (
      <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center p-4 text-slate-100 font-sans">
        <style dangerouslySetInnerHTML={{__html: customStyles}} />
        <div className="text-center space-y-4 ios-pop">
          <Loader2 size={48} className="animate-spin text-indigo-500 mx-auto" />
          <p className="text-indigo-300 font-black animate-pulse uppercase tracking-widest text-[10px]">Loading Game Data...</p>
          {currentTime.getSeconds() % 10 > 7 && (
             <p className="text-slate-500 text-[9px] max-w-[200px] mx-auto animate-fade-in italic">"ถ้านานเกินไป มึงน่าจะยังไม่ได้เปิด Anonymous Login ใน Firebase นะ..."</p>
          )}
        </div>
      </div>
    );
  }

  if (isCreating) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center p-4 selection:bg-indigo-500 font-sans text-slate-100">
        <style dangerouslySetInnerHTML={{__html: customStyles}} />
        <div className="max-w-md w-full bg-neutral-900/80 backdrop-blur-2xl rounded-[2.5rem] p-8 border border-white/10 shadow-2xl relative overflow-hidden ios-pop">
          {onboardingStep === 1 && (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                 <div className="bg-indigo-600/20 text-indigo-400 w-16 h-16 rounded-[1.5rem] mx-auto flex items-center justify-center mb-4 border border-indigo-500/30"><UserPlus size={32}/></div>
                 <h2 className="text-2xl font-black text-white uppercase">สร้างโปรไฟล์ผู้เล่น</h2>
                 <p className="text-slate-400 text-sm">ยินดีต้อนรับสู่ Real-life RPG</p>
              </div>
              <input type="text" value={formName} onChange={e => setFormName(e.target.value)} placeholder="นามแฝงของคุณ..." className="w-full bg-black/50 border border-white/5 rounded-2xl px-5 py-4 text-white focus:border-indigo-500 outline-none transition-all" />
              <button onClick={handleNextStep1} disabled={!formName.trim()} className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl disabled:opacity-50 flex justify-center items-center gap-2 ios-active-scale">ถัดไป <ChevronRight size={18}/></button>
            </div>
          )}
          {onboardingStep === 2 && (
            <div className="space-y-5">
              <div className="text-center">
                 <h2 className="text-2xl font-black text-white uppercase">เจาะลึกโปรไฟล์</h2>
                 <p className="text-slate-400 text-sm">ข้อมูลนี้จะถูกส่งให้ AI ประเมินสแตท</p>
              </div>
              <input type="text" value={formProfession} onChange={e => setFormProfession(e.target.value)} placeholder="อาชีพปัจจุบัน หรือ สิ่งที่อยากเป็น..." className="w-full bg-black/50 border border-white/5 rounded-2xl px-4 py-3 text-white focus:border-fuchsia-500 outline-none text-sm" />
              <input type="text" value={formGoal} onChange={e => setFormGoal(e.target.value)} placeholder="เป้าหมายหลักในชีวิต..." className="w-full bg-black/50 border border-white/5 rounded-2xl px-4 py-3 text-white focus:border-fuchsia-500 outline-none text-sm" />
              <input type="text" value={formWeakness} onChange={e => setFormWeakness(e.target.value)} placeholder="จุดอ่อนที่อยากแก้..." className="w-full bg-black/50 border border-white/5 rounded-2xl px-4 py-3 text-white focus:border-fuchsia-500 outline-none text-sm" />
              <button onClick={analyzeClassWithAI} disabled={!formProfession || !formGoal || !formWeakness || isAnalyzingData} className="w-full bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white font-black py-4 rounded-2xl disabled:opacity-50 ios-active-scale">
                {isAnalyzingData ? <Loader2 size={18} className="animate-spin mx-auto"/> : "ประเมินคลาสตั้งต้น"}
              </button>
            </div>
          )}
          {onboardingStep === 3 && analyzedClass && (
            <div className="space-y-5">
              <div className="text-center">
                 <div className="bg-emerald-500/20 text-emerald-400 w-14 h-14 rounded-[1.5rem] mx-auto flex items-center justify-center mb-2 border border-emerald-500/30"><CheckCircle2 size={28}/></div>
                 <h2 className="text-2xl font-black text-white italic leading-tight">{analyzedClass.className}</h2>
                 <p className="text-slate-400 text-[10px] uppercase tracking-widest">คลาสที่คู่ควรกับคุณ (Tier 1)</p>
              </div>
              <div className="bg-black/30 p-4 rounded-3xl border border-white/5">
                 <p className="text-[10px] font-bold text-slate-500 uppercase mb-2">เปลี่ยนนิสัยด้วย Micro-Habits</p>
                 <textarea value={userStory} onChange={(e) => setUserStory(e.target.value)} placeholder="เล่าปัญหาของคุณมาเลย AI จะเปลี่ยนมันเป็นเควสให้..." className="w-full h-24 bg-white/5 border border-white/10 rounded-2xl p-4 text-sm text-white focus:outline-none resize-none" />
                 <button onClick={generateQuestsFromStory} disabled={!userStory.trim() || isGeneratingQuests} className="w-full bg-indigo-600/30 text-indigo-300 border border-indigo-500/50 rounded-xl py-3 text-xs font-bold mt-2 ios-active-scale">
                   {isGeneratingQuests ? <Loader2 size={16} className="animate-spin mx-auto"/> : "ให้ AI สร้าง Micro-Habits"}
                 </button>
                 <button onClick={() => setOnboardingStep(4)} className="w-full text-slate-500 text-[10px] uppercase font-bold mt-2 ios-active-scale">ข้าม</button>
              </div>
            </div>
          )}
          {onboardingStep === 4 && (
             <div className="space-y-6 text-center">
                <div className="bg-indigo-600 w-16 h-16 rounded-[1.5rem] mx-auto flex items-center justify-center mb-4"><ListTodo className="text-white" size={32}/></div>
                <h2 className="text-2xl font-black text-white">ตารางนิสัยพร้อมแล้ว!</h2>
                <button onClick={completeOnboarding} className="w-full bg-white text-black font-black py-4 rounded-2xl ios-active-scale">เริ่มเปลี่ยนชีวิต!</button>
             </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-slate-100 p-3 md:p-6 font-sans pb-20">
      <style dangerouslySetInnerHTML={{__html: customStyles}} />
      <div className="max-w-2xl mx-auto space-y-6">
        <header className="bg-neutral-900 rounded-[2.5rem] p-6 border border-white/5 relative overflow-hidden ios-pop">
          <div className="flex justify-between items-start relative z-10">
            <div>
              <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-black px-2.5 py-1 rounded-lg uppercase">
                {charData?.starterClass} T{charData?.classTier || 1}
              </span>
              <h1 className="text-4xl font-black text-white italic tracking-tight mt-2">{charData?.name || 'PLAYER'}</h1>
              <p className="text-xs text-slate-400">{charData?.profession}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">AVG LV</p>
              <p className="text-3xl font-black text-white">{avgLv}</p>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-4 gap-2">
            {Object.entries(stats).filter(([k])=>k!=='EXP').map(([s, v]) => (
              <div key={s} className="bg-black/40 p-2 rounded-2xl border border-white/5 text-center">
                <p className="text-[8px] text-slate-500 font-black uppercase">{s}</p>
                <p className="text-sm font-black text-white">Lv.{v}</p>
              </div>
            ))}
          </div>
        </header>

        <section className="space-y-3">
          <div className="flex gap-2 bg-black/40 p-1 rounded-2xl border border-white/5">
            {['daily', 'monthly', 'yearly'].map(t => (
              <button key={t} onClick={() => setView(t)} className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase transition-all ios-active-scale ${view === t ? 'bg-indigo-600 text-white' : 'text-slate-500'}`}>{t}</button>
            ))}
          </div>

          <div className="space-y-3">
            {customTasks.filter(t=>t.type===view).map(task => (
              <div key={task.id} onClick={()=>toggleMainTask(task.id)} className={`flex items-center justify-between bg-white/5 p-5 rounded-[2rem] border cursor-pointer transition-all ios-active-scale ${completedTasks[task.id] ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-white/5'}`}>
                <div>
                  <h3 className={`font-bold text-base ${completedTasks[task.id] ? 'text-slate-500 line-through' : 'text-white'}`}>{task.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{task.desc}</p>
                </div>
                <div className={`p-3 rounded-[1.2rem] ${completedTasks[task.id] ? 'bg-emerald-500' : 'bg-black/50'}`}>
                  {completedTasks[task.id] ? <CheckCircle2 size={24} className="text-white" /> : <Circle size={24} className="text-slate-500" />}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 p-4 bg-white/5 border border-white/5 rounded-[2rem] space-y-2">
            <input type="text" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder="เพิ่มเควสใหม่..." className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-sm text-white focus:outline-none" />
            <button onClick={addNewQuestWithAI} disabled={isAddingQuest || !newTaskTitle.trim()} className="w-full bg-indigo-600/20 border border-indigo-500/30 text-indigo-300 font-bold py-3 rounded-xl flex items-center justify-center gap-2 text-xs ios-active-scale">
              {isAddingQuest ? <Loader2 size={14} className="animate-spin"/> : <Sparkles size={14}/>} ให้ AI สร้างเควสย่อย
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default App;