import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileSpreadsheet,
  Printer,
  Undo,
  Redo,
  Bold,
  Italic,
  AlignLeft,
  ChevronDown,
  Trash2,
  Plus,
  AlertCircle,
  CheckCircle,
  Info,
  MapPin,
  UploadCloud,
  Search,
  RefreshCw,
  Clock,
  Save,
  Calendar,
  Database,
  History,
  X,
  ArrowRight,
  Edit2,
  UserPlus,
  Users,
  ArrowLeftRight,
  Repeat,
  UserX,
  FileText,
  Eye,
  Pencil,
  Check,
  ClipboardList,
  User,
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithCustomToken,
  signInAnonymously,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
  collection,
  getDocs,
} from 'firebase/firestore';

// --- CONFIGURAÇÃO DO FIREBASE (Adaptado para Exportação/StackBlitz) ---
const getFirebaseConfig = () => {
  try {
    // Verifica se está no ambiente de preview interno
    if (typeof __firebase_config !== 'undefined') {
      return JSON.parse(__firebase_config);
    }
  } catch (e) {
    console.warn('Ambiente externo detectado (StackBlitz/Local).');
  } // PARA STACKBLITZ: Substitua os campos abaixo com os dados do seu Console Firebase

  return {
    apiKey: 'AIzaSyDIHnmkT3_apA_y2WmWHQb_eTtaeGaEcF4',
    authDomain: 'escala-facil-df806.firebaseapp.com',
    projectId: 'escala-facil-df806',
    storageBucket: 'escala-facil-df806.firebasestorage.app',
    messagingSenderId: '385946696318',
    appId: '1:385946696318:web:4fddc645c45c9118e6b62f',
  };
};

const firebaseConfig = getFirebaseConfig();
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId =
  typeof __app_id !== 'undefined' ? __app_id : 'empresa-onibus-escala';

const App = () => {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('BASE');
  const [dataLoaded, setDataLoaded] = useState(false);
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [importStatus, setImportStatus] = useState('');
  const [pdfLibReady, setPdfLibReady] = useState(false);
  const [extractedTextDebug, setExtractedTextDebug] = useState('');
  const [showDebug, setShowDebug] = useState(false); // Estados para Histórico e Logs

  const [showHistory, setShowHistory] = useState(false);
  const [historyList, setHistoryList] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false); // LOGS DE ALTERAÇÃO
  const [logs, setLogs] = useState([]);
  const [showLogs, setShowLogs] = useState(false);
  const [operatorName, setOperatorName] = useState('');

  const fileInputRef = useRef(null);

  const [baseData, setBaseData] = useState([]); // Estados para edição
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});

  const [inputs, setInputs] = useState([]);
  const [reservasFixos, setReservasFixos] = useState([]);
  const [newInput, setNewInput] = useState('');
  const [assignments, setAssignments] = useState({});
  const [tcFolga, setTcFolga] = useState([]);
  const [newTcFolga, setNewTcFolga] = useState({
    motorista: '',
    tipo: 'TROCA',
    substituto: '',
  });
  const [faltas, setFaltas] = useState([]);
  const [newFalta, setNewFalta] = useState({
    motorista: '',
    motivo: 'ATESTADO',
    obs: '',
  });
  const [periodTransfers, setPeriodTransfers] = useState({}); // Carrega PDF.js via CDN

  useEffect(() => {
    if (window.pdfjsLib) {
      setPdfLibReady(true);
      return;
    }
    const script = document.createElement('script');
    script.src =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.async = true;
    script.onload = () => {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;
        setPdfLibReady(true);
      }
    };
    document.body.appendChild(script);
  }, []); // Auth Simplificada

  useEffect(() => {
    const initAuth = async () => {
      try {
        if (
          typeof __initial_auth_token !== 'undefined' &&
          __initial_auth_token
        ) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (e) {
        console.error('Erro na autenticação:', e);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []); // Load Data

  useEffect(() => {
    if (!user || !selectedDate) return;
    const docRef = doc(
      db,
      'artifacts',
      appId,
      'public',
      'data',
      'escalas_diarias',
      selectedDate
    );

    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setBaseData(data.baseData || []);
        setInputs(data.inputs || []);
        setReservasFixos(data.reservasFixos || []);
        setAssignments(data.assignments || {});
        setTcFolga(data.tcFolga || []);
        setFaltas(data.faltas || []);
        setPeriodTransfers(data.periodTransfers || {});
        setLogs(data.logs || []);
        setDataLoaded(Array.isArray(data.baseData) && data.baseData.length > 0);
        setLastSaved(new Date().toLocaleTimeString());
      } else {
        setBaseData([]);
        setInputs([]);
        setReservasFixos([]);
        setAssignments({});
        setTcFolga([]);
        setFaltas([]);
        setPeriodTransfers({});
        setLogs([]);
        setDataLoaded(false);
        setLastSaved(null);
      }
    });
    return () => unsubscribe();
  }, [user, selectedDate]); // Save Data

  const handleSave = async () => {
    if (!user) return;
    setIsSaving(true);
    try {
      const newLog = {
        timestamp: new Date().toISOString(),
        user: operatorName || user.email || 'Anônimo',
        action: 'Escala Salva/Atualizada',
      };
      const updatedLogs = [newLog, ...logs].slice(0, 100);

      const docRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'escalas_diarias',
        selectedDate
      );
      await setDoc(docRef, {
        baseData,
        inputs,
        reservasFixos,
        assignments,
        tcFolga,
        faltas,
        periodTransfers,
        logs: updatedLogs,
        updatedAt: new Date().toISOString(),
        updatedBy: user.uid,
      });
      setLogs(updatedLogs);
      setLastSaved(new Date().toLocaleTimeString());
      setTimeout(() => setIsSaving(false), 500);
    } catch (e) {
      console.error('Erro ao salvar:', e);
      setIsSaving(false);
      alert('Erro ao salvar! Verifique o console.');
    }
  };

  const fetchHistory = async () => {
    if (!user) return;
    setLoadingHistory(true);
    try {
      const colRef = collection(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'escalas_diarias'
      );
      const snapshot = await getDocs(colRef);
      const list = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      list.sort((a, b) => new Date(b.id) - new Date(a.id));
      setHistoryList(list);
      setShowHistory(true);
    } catch (e) {
      console.error('Erro ao buscar histórico:', e);
    } finally {
      setLoadingHistory(false);
    }
  }; // --- NOVA LÓGICA DE IMPORTAÇÃO (VISUAL) ---

  const handleFileChange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    if (!pdfLibReady || !window.pdfjsLib) {
      alert('Leitor PDF carregando...');
      return;
    }

    setImportStatus('Lendo PDF com reconstrução visual...');
    setExtractedTextDebug('');

    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = window.pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;

      const extractedData = [];
      let idCounter = 1;
      let debugTextTotal = '';

      for (let i = 1; i <= pdf.numPages; i++) {
        setImportStatus(`Analisando layout pág. ${i}/${pdf.numPages}...`);
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const items = textContent.items;
        const rows = {};
        const Y_TOLERANCE = 4;

        items.forEach((item) => {
          const y = item.transform[5];
          let foundRowY = Object.keys(rows).find(
            (key) => Math.abs(parseFloat(key) - y) < Y_TOLERANCE
          );
          if (foundRowY) {
            rows[foundRowY].push(item);
          } else {
            rows[y] = [item];
          }
        });

        const sortedYKeys = Object.keys(rows).sort(
          (a, b) => parseFloat(b) - parseFloat(a)
        );
        let currentLinha = 'INDEF';

        sortedYKeys.forEach((y) => {
          const rowItems = rows[y].sort(
            (a, b) => a.transform[4] - b.transform[4]
          );
          const lineText = rowItems.map((item) => item.str).join(' ');
          debugTextTotal += `[Y=${Math.round(y)}] ${lineText}\n`;

          const linhaMatch = lineText.match(/Linha:\s*(\d{3})/i);
          if (linhaMatch) {
            currentLinha = linhaMatch[1];
          }

          const regexViagemLine =
            /(\b\d{0,3}[I]?M\d?\b)(?:.*?)(\d{1,2}:\d{2})(?:.*?)(\d{1,2}:\d{2})(?:.*?)(\d{5,7})/i;
          const match = regexViagemLine.exec(lineText);
          if (match) {
            let tabela = match[1];
            let ini = match[2];
            let fim = match[3];
            let chapa = match[4];

            if (ini.length === 4) ini = '0' + ini;
            if (fim.length === 4) fim = '0' + fim;

            let local = 'G.2';
            if (lineText.includes('FERRY')) local = 'FERRY';
            if (lineText.includes('BNH')) local = 'BNH';
            if (lineText.includes('MAU')) local = 'MAU';
            if (lineText.includes('JME')) local = 'JME';
            if (lineText.includes('PCA R')) local = 'PCA R';
            if (lineText.includes('TERMI')) local = 'TERMI';
            if (lineText.includes('GIL')) local = 'GIL';

            extractedData.push({
              id: idCounter++,
              linha: currentLinha,
              tabela: tabela,
              ini: ini,
              fim: fim,
              local: local,
              chapa: chapa,
            });
          }
        });
        debugTextTotal += '\n';
      }

      setExtractedTextDebug(debugTextTotal);

      if (extractedData.length > 0) {
        setBaseData(extractedData);
        setDataLoaded(true);
        setImportStatus(`Sucesso! ${extractedData.length} viagens importadas.`);
      } else {
        setImportStatus('Aviso: Nenhuma viagem identificada.');
      }
    } catch (error) {
      console.error('Erro PDF:', error);
      setImportStatus('Erro ao ler o arquivo.');
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current.click();
  };
  const handleImportMock = () => {
    setBaseData([
      {
        id: 1,
        linha: '004',
        tabela: '1M',
        ini: '05:00',
        fim: '11:00',
        local: 'G.2',
        chapa: '113751',
      },
      {
        id: 2,
        linha: '004',
        tabela: '2M',
        ini: '14:00',
        fim: '20:00',
        local: 'G.2',
        chapa: '113751',
      },
    ]);
    setDataLoaded(true);
    setImportStatus('Dados teste carregados.');
  }; // Funções Auxiliares

  const getLinesForChapa = (chapa) => {
    if (!baseData) return '';
    const lines = baseData
      .filter((r) => r.chapa === chapa && r.ini !== '')
      .map((r) => `L:${r.linha} (${r.tabela})`);
    return [...new Set(lines)].join(', ');
  };
  const handleTransfer = (ids, targetPeriod) => {
    const newTransfers = { ...periodTransfers };
    ids.forEach((id) => {
      newTransfers[id] = targetPeriod;
    });
    setPeriodTransfers(newTransfers);
  };
  const handleAddTcFolga = () => {
    if (newTcFolga.motorista) {
      setTcFolga([...tcFolga, { ...newTcFolga, id: Date.now() }]);
      setNewTcFolga({ motorista: '', tipo: 'TROCA', substituto: '' });
    }
  };
  const handleRemoveTcFolga = (id) =>
    setTcFolga(tcFolga.filter((item) => item.id !== id));
  const handleAddFalta = () => {
    if (newFalta.motorista) {
      setFaltas([...faltas, { ...newFalta, id: Date.now() }]);
      setNewFalta({ motorista: '', motivo: 'ATESTADO', obs: '' });
    }
  };
  const handleRemoveFalta = (id) =>
    setFaltas(faltas.filter((item) => item.id !== id));
  const handleAddInput = () => {
    if (newInput && !inputs.includes(newInput)) {
      setInputs([...inputs, newInput]);
      setNewInput('');
    }
  };
  const handleRemoveInput = (chapa) =>
    setInputs(inputs.filter((i) => i !== chapa));
  const handleGroupAssign = (idsDoGrupo, motorista) => {
    const novasAtribuicoes = { ...assignments };
    idsDoGrupo.forEach((id) => {
      novasAtribuicoes[id] = motorista;
    });
    setAssignments(novasAtribuicoes);
  };

  const handleStartEdit = (row) => {
    setEditingId(row.id);
    setEditForm({ ...row });
  };
  const handleSaveEdit = () => {
    setBaseData(baseData.map((row) => (row.id === editingId ? editForm : row)));
    setEditingId(null);
  };
  const handleCancelEdit = () => {
    setEditingId(null);
    setEditForm({});
  };
  const handleDeleteRow = (id) => {
    if (window.confirm('Tem certeza que deseja remover esta linha?')) {
      setBaseData(baseData.filter((row) => row.id !== id));
    }
  };
  const handleAddManualRow = () => {
    const nextId =
      baseData.length > 0 ? Math.max(...baseData.map((r) => r.id)) + 1 : 1;
    const newRow = {
      id: nextId,
      linha: '000',
      tabela: '1M',
      ini: '00:00',
      fim: '00:00',
      local: 'G.2',
      chapa: '000000',
    };
    setBaseData([...baseData, newRow]);
    handleStartEdit(newRow);
  }; // Cálculos

  const duplicatesSet = useMemo(() => {
    const counts = {};
    const dups = new Set();
    if (!baseData || baseData.length === 0 || !assignments) return dups;
    const faltasChapas = faltas.map((f) => f.motorista);
    const furos = baseData.filter(
      (row) =>
        (inputs.includes(row.chapa) || faltasChapas.includes(row.chapa)) &&
        row.ini !== ''
    );
    const groups = {};
    furos.forEach((row) => {
      const groupKey = `${row.linha}-${row.chapa}`;
      if (!groups[groupKey]) groups[groupKey] = [];
      groups[groupKey].push(row.id);
    });
    Object.values(groups).forEach((ids) => {
      const assignedDriver = assignments[ids[0]];
      if (assignedDriver && assignedDriver.trim() !== '')
        counts[assignedDriver] = (counts[assignedDriver] || 0) + 1;
    });
    Object.entries(counts).forEach(([driver, count]) => {
      if (count > 1) dups.add(driver);
    });
    return dups;
  }, [baseData, inputs, faltas, assignments]);

  const assignedDriversSet = useMemo(() => {
    const set = new Set();
    if (assignments)
      Object.values(assignments).forEach((driver) => {
        if (driver && driver.trim() !== '') set.add(driver.trim());
      });
    return set;
  }, [assignments]);

  const faltasMap = useMemo(() => {
    const map = {};
    faltas.forEach((f) => {
      map[f.motorista] = f.motivo;
    });
    return map;
  }, [faltas]);

  const checkDuplicate = (motorista) => duplicatesSet.has(motorista); // RENDERERS

  const renderLogsTab = () => (
    <div className="p-6 max-w-4xl mx-auto">
             {' '}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                   {' '}
        <div className="p-4 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
                         {' '}
          <h3 className="font-bold text-gray-700 flex items-center gap-2">
                               {' '}
            <ClipboardList size={20} className="text-blue-600" /> Registro de
            Alterações (Logs)                {' '}
          </h3>
                         {' '}
          <div className="text-xs text-gray-500">
                                Mostrando as últimas 100 ações                {' '}
          </div>
                     {' '}
        </div>
                               {' '}
        {logs.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
                               {' '}
            <p>Nenhuma alteração registrada para esta data ainda.</p>           
                   {' '}
            <p className="text-xs mt-2">
              Clique em "SALVAR" para gerar um registro.
            </p>
                           {' '}
          </div>
        ) : (
          <table className="w-full text-sm text-left">
                               {' '}
            <thead className="bg-gray-100 text-gray-600 font-semibold text-xs uppercase">
                                     {' '}
              <tr>
                                           {' '}
                <th className="p-4 border-b w-40">Data / Hora</th>             
                             {' '}
                <th className="p-4 border-b">Operador Responsável</th>         
                                 {' '}
                <th className="p-4 border-b">Ação Realizada</th>               
                       {' '}
              </tr>
                                 {' '}
            </thead>
                               {' '}
            <tbody className="divide-y divide-gray-100">
                                     {' '}
              {logs.map((log, idx) => (
                <tr key={idx} className="hover:bg-blue-50 transition-colors">
                                                 {' '}
                  <td className="p-4 text-gray-600">
                                                       {' '}
                    <div className="font-medium text-gray-900">
                      {new Date(log.timestamp).toLocaleDateString('pt-BR')}
                    </div>
                                                       {' '}
                    <div className="text-xs text-blue-600 font-mono mt-0.5">
                      {new Date(log.timestamp).toLocaleTimeString('pt-BR')}
                    </div>
                                                   {' '}
                  </td>
                                                 {' '}
                  <td className="p-4">
                                                       {' '}
                    <div className="flex items-center gap-2">
                                                             {' '}
                      <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-500">
                                                                   {' '}
                        <User size={16} />                                     
                         {' '}
                      </div>
                                                             {' '}
                      <span className="font-bold text-gray-800">
                        {log.user}
                      </span>
                                                         {' '}
                    </div>
                                                   {' '}
                  </td>
                                                 {' '}
                  <td className="p-4 text-gray-600">
                                                        {log.action}           
                                       {' '}
                  </td>
                                             {' '}
                </tr>
              ))}
                                 {' '}
            </tbody>
                           {' '}
          </table>
        )}
               {' '}
      </div>
         {' '}
    </div>
  );

  const renderBaseTab = () => (
    <div className="w-full p-4">
           {' '}
      {!dataLoaded && baseData.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-auto min-h-[300px] bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg p-6">
                    <FileSpreadsheet size={48} className="text-gray-400 mb-4" />
                   {' '}
          <h3 className="text-lg font-bold text-gray-700 mb-2">
                        Carregar Escala Diária (PDF)          {' '}
          </h3>
                   {' '}
          <input
            type="file"
            accept=".pdf"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
          />
                   {' '}
          <p className="text-gray-500 mb-6 text-center max-w-md text-sm">
                        Carregue o PDF oficial. O sistema identificará
            automaticamente a             Linha (no cabeçalho) e as viagens,
            respeitando o layout visual.          {' '}
          </p>
                   {' '}
          <div className="flex flex-col gap-3 w-full max-w-xs">
                       {' '}
            <button
              onClick={triggerFileInput}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-bold flex items-center justify-center gap-2 shadow-lg transition-all hover:scale-105"
            >
                            <FileText size={20} /> Selecionar PDF            {' '}
            </button>
                       {' '}
            <button
              onClick={handleImportMock}
              className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg font-bold flex items-center justify-center gap-2 text-xs"
            >
                            <UploadCloud size={14} /> Usar Teste (Mock)        
                 {' '}
            </button>
                         
            <button
              onClick={() => {
                setDataLoaded(true);
                handleAddManualRow();
              }}
              className="bg-gray-100 hover:bg-gray-200 text-gray-600 px-4 py-2 rounded-lg font-bold flex items-center justify-center gap-2 text-xs border border-gray-300"
            >
                            <Plus size={14} /> Começar do Zero (Manual)        
                 {' '}
            </button>
                     {' '}
          </div>
                   {' '}
          {importStatus && (
            <div className="mt-4 text-sm text-blue-600 font-bold animate-pulse text-center">
                            {importStatus}           {' '}
            </div>
          )}
                   {' '}
          <div className="mt-8 w-full border-t pt-4">
                       {' '}
            <button
              onClick={() => setShowDebug(!showDebug)}
              className="text-xs text-gray-400 underline flex items-center gap-1 mx-auto mb-2"
            >
                            <Eye size={12} />              {' '}
              {showDebug ? 'Ocultar Texto Lido' : 'Ver Texto Lido (Debug)'}     
                   {' '}
            </button>
                       {' '}
            {showDebug && (
              <textarea
                className="w-full h-40 text-[10px] font-mono border p-2 bg-gray-100 rounded"
                value={extractedTextDebug || 'Nenhum texto extraído ainda.'}
                readOnly
              />
            )}
                     {' '}
          </div>
                 {' '}
        </div>
      ) : (
        <div className="w-full">
                   {' '}
          <div className="bg-blue-50 p-2 rounded border border-blue-200 mb-4 text-xs text-blue-800 flex justify-between items-center sticky top-0 z-20 shadow-sm">
                       {' '}
            <span>
                            <strong>{baseData.length}</strong> registros.      
                   {' '}
            </span>
                         
            <div className="flex gap-2">
                             {' '}
              <button
                onClick={handleAddManualRow}
                className="text-blue-700 bg-blue-100 hover:bg-blue-200 px-3 py-1 rounded font-bold flex items-center gap-1"
              >
                                <Plus size={14} /> Adicionar Linha              
                 {' '}
              </button>
                             {' '}
              <button
                onClick={() => {
                  if (
                    window.confirm('Apagar todos os dados e importar novo?')
                  ) {
                    setBaseData([]);
                    setDataLoaded(false);
                  }
                }}
                className="text-red-600 underline font-bold px-2"
              >
                                Limpar Tudo                {' '}
              </button>
                         {' '}
            </div>
                     {' '}
          </div>
                   {' '}
          <div className="overflow-auto border border-gray-300 rounded max-h-[500px]">
                       {' '}
            <table className="w-full border-collapse text-xs">
                           {' '}
              <thead className="sticky top-0 bg-gray-100 shadow-sm z-10">
                               {' '}
                <tr>
                                   {' '}
                  <th className="p-2 border-r text-left w-20">Ações</th>       
                            <th className="p-2 border-r text-left">Linha</th>   
                                <th className="p-2 border-r text-left">Tab</th> 
                                 {' '}
                  <th className="p-2 border-r text-center">Início</th>         
                          <th className="p-2 border-r text-center">Fim</th>     
                              <th className="p-2 border-r text-left">Local</th> 
                                  <th className="p-2 text-left">Chapa</th>     
                           {' '}
                </tr>
                             {' '}
              </thead>
                           {' '}
              <tbody>
                               {' '}
                {baseData.map((row) => (
                  <tr
                    key={row.id}
                    className={`hover:bg-blue-50 border-b border-gray-100 ${
                      editingId === row.id ? 'bg-yellow-50' : ''
                    }`}
                  >
                                         
                    <td className="p-2 border-r flex gap-1 justify-center">
                                             {' '}
                      {editingId === row.id ? (
                        <>
                                                         {' '}
                          <button
                            onClick={handleSaveEdit}
                            className="text-green-600 hover:bg-green-100 p-1 rounded"
                          >
                            <Check size={14} />
                          </button>
                                                         {' '}
                          <button
                            onClick={handleCancelEdit}
                            className="text-red-500 hover:bg-red-100 p-1 rounded"
                          >
                            <X size={14} />
                          </button>
                                                     {' '}
                        </>
                      ) : (
                        <>
                                                         {' '}
                          <button
                            onClick={() => handleStartEdit(row)}
                            className="text-gray-500 hover:text-blue-600 hover:bg-blue-100 p-1 rounded"
                          >
                            <Pencil size={14} />
                          </button>
                                                         {' '}
                          <button
                            onClick={() => handleDeleteRow(row.id)}
                            className="text-gray-400 hover:text-red-600 hover:bg-red-100 p-1 rounded"
                          >
                            <Trash2 size={14} />
                          </button>
                                                     {' '}
                        </>
                      )}
                                         {' '}
                    </td>
                                                           {' '}
                    {editingId === row.id ? (
                      <>
                                                   {' '}
                        <td className="p-2 border-r">
                          <input
                            className="w-full border p-1 rounded"
                            value={editForm.linha}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                linha: e.target.value,
                              })
                            }
                          />
                        </td>
                                                   {' '}
                        <td className="p-2 border-r">
                          <input
                            className="w-full border p-1 rounded"
                            value={editForm.tabela}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                tabela: e.target.value,
                              })
                            }
                          />
                        </td>
                                                   {' '}
                        <td className="p-2 border-r">
                          <input
                            className="w-full border p-1 rounded text-center"
                            value={editForm.ini}
                            onChange={(e) =>
                              setEditForm({ ...editForm, ini: e.target.value })
                            }
                          />
                        </td>
                                                   {' '}
                        <td className="p-2 border-r">
                          <input
                            className="w-full border p-1 rounded text-center"
                            value={editForm.fim}
                            onChange={(e) =>
                              setEditForm({ ...editForm, fim: e.target.value })
                            }
                          />
                        </td>
                                                   {' '}
                        <td className="p-2 border-r">
                          <input
                            className="w-full border p-1 rounded"
                            value={editForm.local}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                local: e.target.value,
                              })
                            }
                          />
                        </td>
                                                   {' '}
                        <td className="p-2 border-r">
                          <input
                            className="w-full border p-1 rounded font-bold"
                            value={editForm.chapa}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                chapa: e.target.value,
                              })
                            }
                          />
                        </td>
                                               {' '}
                      </>
                    ) : (
                      <>
                                                   {' '}
                        <td className="p-2 border-r">{row.linha}</td>           
                                       {' '}
                        <td className="p-2 border-r">{row.tabela}</td>         
                                         {' '}
                        <td className="p-2 border-r text-center">{row.ini}</td> 
                                                 {' '}
                        <td className="p-2 border-r text-center">{row.fim}</td> 
                                                 {' '}
                        <td className="p-2 border-r">{row.local}</td>           
                                       {' '}
                        <td className="p-2 font-bold">{row.chapa}</td>         
                                     {' '}
                      </>
                    )}
                                     {' '}
                  </tr>
                ))}
                             {' '}
              </tbody>
                         {' '}
            </table>
                     {' '}
          </div>
                 {' '}
        </div>
      )}
         {' '}
    </div>
  );

  const renderInputTab = () => (
    <div className="p-6 max-w-4xl mx-auto">
           {' '}
      <div className="flex gap-3 mb-6 bg-white p-4 rounded-lg shadow-sm border border-gray-200">
               {' '}
        <input
          value={newInput}
          onChange={(e) => setNewInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAddInput()}
          disabled={!dataLoaded}
          className="w-full border border-gray-300 rounded-md p-2 text-sm outline-none"
          placeholder="Digite Chapa..."
        />
               {' '}
        <button
          onClick={handleAddInput}
          className="bg-green-700 text-white px-6 py-2 rounded-md text-sm font-bold flex items-center gap-2"
        >
                    <Plus size={16} /> Adicionar        {' '}
        </button>
             {' '}
      </div>
           {' '}
      {inputs.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                   {' '}
          <table className="w-full text-sm">
                       {' '}
            <thead className="bg-gray-50 font-semibold border-b border-gray-200">
                           {' '}
              <tr>
                               {' '}
                <th className="p-3 text-left border-r">Chapa</th>               {' '}
                <th className="p-3 text-left border-r">Linhas</th>             
                  <th className="p-3 text-center">Ação</th>             {' '}
              </tr>
                         {' '}
            </thead>
                       {' '}
            <tbody>
                           {' '}
              {inputs.map((chapa, i) => (
                <tr
                  key={i}
                  className="border-b border-gray-100 hover:bg-gray-50"
                >
                                   {' '}
                  <td className="p-3 font-bold border-r">{chapa}</td>           
                       {' '}
                  <td className="p-3 border-r text-xs text-gray-600">
                                        {getLinesForChapa(chapa) || '-'}       
                             {' '}
                  </td>
                                   {' '}
                  <td className="p-3 text-center">
                                       {' '}
                    <button
                      onClick={() => handleRemoveInput(chapa)}
                      className="text-red-400 hover:text-red-600"
                    >
                                            <Trash2 size={16} />               
                         {' '}
                    </button>
                                     {' '}
                  </td>
                                 {' '}
                </tr>
              ))}
                         {' '}
            </tbody>
                     {' '}
          </table>
                 {' '}
        </div>
      )}
         {' '}
    </div>
  );

  const renderTcFolgaTab = () => (
    <div className="p-6 max-w-4xl mx-auto">
           {' '}
      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 mb-6">
               {' '}
        <h3 className="font-bold text-gray-700 mb-4 flex items-center gap-2">
                    <UserPlus size={20} className="text-blue-600" /> Registrar
          TC ou Folga        {' '}
        </h3>
               {' '}
        <div className="flex gap-3 items-end">
                   {' '}
          <div className="flex-1">
                       {' '}
            <label className="block text-xs font-bold text-gray-500 mb-1">
                            Motorista            {' '}
            </label>
                       {' '}
            <input
              className="w-full border p-2 text-sm rounded"
              placeholder="Ex: 113751"
              value={newTcFolga.motorista}
              onChange={(e) =>
                setNewTcFolga({ ...newTcFolga, motorista: e.target.value })
              }
            />
                     {' '}
          </div>
                   {' '}
          <div className="w-32">
                       {' '}
            <label className="block text-xs font-bold text-gray-500 mb-1">
                            Tipo            {' '}
            </label>
                       {' '}
            <select
              className="w-full border p-2 text-sm rounded"
              value={newTcFolga.tipo}
              onChange={(e) =>
                setNewTcFolga({ ...newTcFolga, tipo: e.target.value })
              }
            >
                            <option value="TROCA">Troca</option>             {' '}
              <option value="FOLGA">Folga</option>             {' '}
              <option value="EXTRA">Extra</option>           {' '}
            </select>
                     {' '}
          </div>
                   {' '}
          <div className="flex-1">
                       {' '}
            <label className="block text-xs font-bold text-gray-500 mb-1">
                            Substituto            {' '}
            </label>
                       {' '}
            <input
              className="w-full border p-2 text-sm rounded"
              placeholder="Quem assume?"
              value={newTcFolga.substituto}
              onChange={(e) =>
                setNewTcFolga({ ...newTcFolga, substituto: e.target.value })
              }
            />
                     {' '}
          </div>
                   {' '}
          <button
            onClick={handleAddTcFolga}
            disabled={!newTcFolga.motorista}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white px-4 py-2 rounded text-sm font-bold flex items-center gap-2 h-[38px]"
          >
                        <Plus size={16} /> Adicionar          {' '}
          </button>
                 {' '}
        </div>
             {' '}
      </div>
           {' '}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
               {' '}
        <table className="w-full text-sm">
                   {' '}
          <thead className="bg-gray-100 font-bold border-b border-gray-200 text-gray-600">
                       {' '}
            <tr>
                           {' '}
              <th className="p-3 text-left w-32 border-r">Chapa</th>           
                <th className="p-3 text-center w-24 border-r">Tipo</th>         
                  <th className="p-3 text-left border-r">Substituto / Obs</th> 
                          <th className="p-3 text-center w-16">Ação</th>       
                 {' '}
            </tr>
                     {' '}
          </thead>
                   {' '}
          <tbody>
                       {' '}
            {tcFolga.length === 0 ? (
              <tr>
                               {' '}
                <td colSpan="4" className="p-6 text-center text-gray-400">
                                    Sem registros.                {' '}
                </td>
                             {' '}
              </tr>
            ) : (
              tcFolga.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-gray-100 hover:bg-gray-50"
                >
                                   {' '}
                  <td className="p-3 font-bold border-r text-gray-800">
                                        {item.motorista}                 {' '}
                  </td>
                                   {' '}
                  <td className="p-3 text-center border-r">
                                       {' '}
                    <span className="px-2 py-1 rounded text-xs font-bold bg-blue-100 text-blue-700">
                                            {item.tipo}                   {' '}
                    </span>
                                     {' '}
                  </td>
                                   {' '}
                  <td className="p-3 border-r text-gray-600 font-mono">
                                        {item.substituto || '-'}               
                     {' '}
                  </td>
                                   {' '}
                  <td className="p-3 text-center">
                                       {' '}
                    <button
                      onClick={() => handleRemoveTcFolga(item.id)}
                      className="text-red-400 hover:text-red-600"
                    >
                                            <Trash2 size={16} />               
                         {' '}
                    </button>
                                     {' '}
                  </td>
                                 {' '}
                </tr>
              ))
            )}
                     {' '}
          </tbody>
                 {' '}
        </table>
             {' '}
      </div>
         {' '}
    </div>
  );

  const renderFaltasTab = () => (
    <div className="p-6 max-w-4xl mx-auto">
           {' '}
      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 mb-6 border-l-4 border-l-red-500">
               {' '}
        <h3 className="font-bold text-red-700 mb-4 flex items-center gap-2">
                    <UserX size={20} className="text-red-600" /> Registrar
          Faltas /           Cortados        {' '}
        </h3>
               {' '}
        <div className="flex gap-3 items-end">
                   {' '}
          <div className="flex-1">
                       {' '}
            <label className="block text-xs font-bold text-gray-500 mb-1">
                            Motorista            {' '}
            </label>
                       {' '}
            <input
              className="w-full border p-2 text-sm rounded"
              placeholder="Ex: 113751"
              value={newFalta.motorista}
              onChange={(e) =>
                setNewFalta({ ...newFalta, motorista: e.target.value })
              }
            />
                     {' '}
          </div>
                   {' '}
          <div className="w-32">
                       {' '}
            <label className="block text-xs font-bold text-gray-500 mb-1">
                            Motivo            {' '}
            </label>
                       {' '}
            <select
              className="w-full border p-2 text-sm rounded"
              value={newFalta.motivo}
              onChange={(e) =>
                setNewFalta({ ...newFalta, motivo: e.target.value })
              }
            >
                            <option value="ATESTADO">Atestado</option>         
                  <option value="SUSPENSAO">Suspensão</option>             {' '}
              <option value="CORTADO">Cortado</option>             {' '}
              <option value="OUTROS">Outros</option>           {' '}
            </select>
                     {' '}
          </div>
                   {' '}
          <div className="flex-1">
                       {' '}
            <label className="block text-xs font-bold text-gray-500 mb-1">
                            Obs            {' '}
            </label>
                       {' '}
            <input
              className="w-full border p-2 text-sm rounded"
              placeholder="Detalhes..."
              value={newFalta.obs}
              onChange={(e) =>
                setNewFalta({ ...newFalta, obs: e.target.value })
              }
            />
                     {' '}
          </div>
                   {' '}
          <button
            onClick={handleAddFalta}
            disabled={!newFalta.motorista}
            className="bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white px-4 py-2 rounded text-sm font-bold flex items-center gap-2 h-[38px]"
          >
                        <Plus size={16} /> Lançar          {' '}
          </button>
                 {' '}
        </div>
             {' '}
      </div>
           {' '}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
               {' '}
        <table className="w-full text-sm">
                   {' '}
          <thead className="bg-gray-100 font-bold border-b border-gray-200 text-gray-600">
                       {' '}
            <tr>
                           {' '}
              <th className="p-3 text-left w-32 border-r">Chapa</th>           
                <th className="p-3 text-center w-32 border-r">Motivo</th>       
                    <th className="p-3 text-left border-r">Observação</th>     
                      <th className="p-3 text-center w-16">Ação</th>           {' '}
            </tr>
                     {' '}
          </thead>
                   {' '}
          <tbody>
                       {' '}
            {faltas.length === 0 ? (
              <tr>
                               {' '}
                <td colSpan="4" className="p-6 text-center text-gray-400">
                                    Sem registros.                {' '}
                </td>
                             {' '}
              </tr>
            ) : (
              faltas.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-gray-100 hover:bg-red-50"
                >
                                   {' '}
                  <td className="p-3 font-bold border-r text-gray-800">
                                        {item.motorista}                 {' '}
                  </td>
                                   {' '}
                  <td className="p-3 text-center border-r font-bold text-red-600 text-xs">
                                        {item.motivo}                 {' '}
                  </td>
                                   {' '}
                  <td className="p-3 border-r text-gray-600 font-mono">
                                        {item.obs || '-'}                 {' '}
                  </td>
                                   {' '}
                  <td className="p-3 text-center">
                                       {' '}
                    <button
                      onClick={() => handleRemoveFalta(item.id)}
                      className="text-gray-400 hover:text-red-600"
                    >
                                            <Trash2 size={16} />               
                         {' '}
                    </button>
                                     {' '}
                  </td>
                                 {' '}
                </tr>
              ))
            )}
                     {' '}
          </tbody>
                 {' '}
        </table>
             {' '}
      </div>
         {' '}
    </div>
  );

  const renderEscalaTab = (periodoAlvo) => {
    const faltasChapas = faltas.map((f) => f.motorista);
    const allRowsOfInterest = baseData.filter(
      (row) =>
        (inputs.includes(row.chapa) || faltasChapas.includes(row.chapa)) &&
        row.ini !== ''
    );
    const furos = allRowsOfInterest.filter((row) => {
      if (periodTransfers[row.id])
        return periodTransfers[row.id] === periodoAlvo;
      const hour = parseInt(row.ini.split(':')[0], 10);
      const defaultPeriod = hour < 11 ? 1 : 2;
      return defaultPeriod === periodoAlvo;
    });
    const groupedByLinha = furos.reduce((acc, row) => {
      if (!acc[row.linha]) acc[row.linha] = {};
      if (!acc[row.linha][row.chapa]) acc[row.linha][row.chapa] = [];
      acc[row.linha][row.chapa].push(row);
      return acc;
    }, {});
    const sortedLinhas = Object.keys(groupedByLinha).sort();
    const substitutosDeTc = tcFolga
      .filter((t) => t.substituto && t.substituto.trim() !== '')
      .map((t) => t.substituto.trim());
    const existingOptions = new Set([...inputs, ...reservasFixos]);
    const suggestions = [
      ...inputs.map((chapa) => {
        const isAssigned = assignedDriversSet.has(chapa);
        const isFalta = faltasMap[chapa];
        let label = `${chapa} ${isAssigned ? '(JÁ ESCALADO)' : '(Disponível)'}`;
        if (isFalta) label = `${chapa} (INDISPONÍVEL - ${isFalta})`;
        return { value: chapa, label };
      }),
      ...substitutosDeTc
        .filter((sub) => !existingOptions.has(sub))
        .map((sub) => {
          const isAssigned = assignedDriversSet.has(sub);
          const isFalta = faltasMap[sub];
          let label = `${sub} ${
            isAssigned ? '(JÁ ESCALADO)' : '(Vindo de TC/Folga)'
          }`;
          if (isFalta) label = `${sub} (INDISPONÍVEL - ${isFalta})`;
          return { value: sub, label };
        }),
      ...reservasFixos.map((r) => {
        const isAssigned = assignedDriversSet.has(r);
        const isFalta = faltasMap[r];
        let label = `${r} ${isAssigned ? '(JÁ ESCALADO)' : '(Livre)'}`;
        if (isFalta) label = `${r} (INDISPONÍVEL - ${isFalta})`;
        return { value: r, label };
      }),
    ];
    const targetTransferPeriod = periodoAlvo === 1 ? 2 : 1;

    return (
      <div className="w-full">
               {' '}
        <datalist id="motoristas-list">
                   {' '}
          {suggestions.map((s, i) => (
            <option key={i} value={s.value}>
                            {s.label}           {' '}
            </option>
          ))}
                 {' '}
        </datalist>
               {' '}
        {!dataLoaded ? (
          <div className="p-10 text-center text-gray-500">
                        Importe os dados na aba 1.          {' '}
          </div>
        ) : (
          <>
                       {' '}
            <div className="bg-white border-b border-gray-300 px-4 py-2 flex items-center justify-between text-xs text-gray-500">
                           {' '}
              <span>
                                Visualização:{' '}
                <strong>{periodoAlvo}º PERÍODO</strong> -                {' '}
                {new Date(selectedDate).toLocaleDateString('pt-BR')}           
                 {' '}
              </span>
                            <span>{furos.length} trechos encontrados</span>     
                   {' '}
            </div>
                       {' '}
            <div className="overflow-auto pb-20">
                           {' '}
              <table className="w-full border-collapse text-xs">
                               {' '}
                <thead>
                                   {' '}
                  <tr className="bg-gray-100 text-gray-600 font-bold border-b-2 border-gray-400">
                                       {' '}
                    <th className="border-r p-2 w-12 bg-gray-50">Linha</th>     
                                 {' '}
                    <th className="border-r p-2 w-12 bg-gray-50">Tab</th>       
                               {' '}
                    <th className="border-r p-2 w-16 bg-blue-50 text-center text-blue-900 border-l border-l-gray-300">
                                            Início                    {' '}
                    </th>
                                       {' '}
                    <th className="border-r p-2 w-16 bg-orange-50 text-center text-orange-900">
                                            Fim                    {' '}
                    </th>
                                       {' '}
                    <th className="border-r p-2 w-24 bg-gray-50 text-left">
                                            Local                    {' '}
                    </th>
                                       {' '}
                    <th
                      className="border-r p-1 w-8 text-center bg-gray-200"
                      title="Transferir Período"
                    >
                                            TR                    {' '}
                    </th>
                                       {' '}
                    <th className="border-r border-l-4 border-l-black p-2 w-24 bg-gray-100 text-center text-black">
                                            SAIU                    {' '}
                    </th>
                                       {' '}
                    <th className="border-r p-2 bg-green-50 text-green-900 border-b-2 border-green-600 text-left w-32">
                                            MOTORISTA NOVO                    {' '}
                    </th>
                                       {' '}
                    <th className="border-r p-2 w-24 bg-gray-50 text-center">
                                            Status                    {' '}
                    </th>
                                     {' '}
                  </tr>
                                 {' '}
                </thead>
                               {' '}
                <tbody>
                                   {' '}
                  {sortedLinhas.length === 0 ? (
                    <tr>
                                           {' '}
                      <td
                        colSpan="9"
                        className="p-8 text-center text-gray-400 italic"
                      >
                                                Nenhum furo neste período.      
                                       {' '}
                      </td>
                                         {' '}
                    </tr>
                  ) : (
                    sortedLinhas.map((linha) => {
                      const chapasNaLinha = groupedByLinha[linha];
                      const sortedChapas = Object.keys(chapasNaLinha).sort();
                      return (
                        <React.Fragment key={linha}>
                                                   {' '}
                          <tr className="bg-blue-100 border-t-2 border-b-2 border-blue-400">
                                                       {' '}
                            <td
                              colSpan="9"
                              className="p-1.5 px-3 font-bold text-blue-900 text-[12px]"
                            >
                                                            LINHA {linha}       
                                                 {' '}
                            </td>
                                                     {' '}
                          </tr>
                                                   {' '}
                          {sortedChapas.map((chapa) => {
                            const groupRows = chapasNaLinha[chapa];
                            const firstRow = groupRows[0];
                            const groupIds = groupRows.map((r) => r.id);
                            const assigned = assignments[firstRow.id] || '';
                            const isDup = checkDuplicate(assigned);
                            let statusText = assigned ? 'OK' : '-';
                            let statusColor = assigned
                              ? 'text-green-600 font-bold bg-green-50'
                              : 'text-gray-300';
                            if (isDup) {
                              statusText = 'DUPLICIDADE';
                              statusColor = 'text-red-600 font-bold bg-red-100';
                            }
                            const isFalta = faltasMap[chapa];
                            if (isFalta) statusText = `FALTA: ${isFalta}`;
                            const isLastOfGroup = (idx) =>
                              idx === groupRows.length - 1;
                            return (
                              <React.Fragment key={`${linha}-${chapa}`}>
                                                               {' '}
                                {groupRows.map((row, index) => {
                                  const bottomBorderClass = isLastOfGroup(index)
                                    ? 'border-b-2 border-black'
                                    : 'border-b border-gray-200';
                                  return (
                                    <tr
                                      key={row.id}
                                      className={`${bottomBorderClass} hover:bg-gray-50`}
                                    >
                                                                           {' '}
                                      {index === 0 && (
                                        <td
                                          className={`border-r p-2 font-bold text-gray-700 bg-white align-middle ${bottomBorderClass}`}
                                          rowSpan={groupRows.length}
                                        >
                                                                               
                                              {row.linha}                       
                                                         {' '}
                                        </td>
                                      )}
                                                                           {' '}
                                      <td className="border-r p-2 text-gray-600 bg-white">
                                                                               {' '}
                                        {row.tabela}                           
                                                 {' '}
                                      </td>
                                                                           {' '}
                                      <td className="border-r p-2 text-center text-blue-800 font-bold bg-blue-50/30 font-mono border-l border-l-gray-300">
                                                                               {' '}
                                        {row.ini}                               
                                             {' '}
                                      </td>
                                                                           {' '}
                                      <td className="border-r p-2 text-center text-orange-800 font-bold bg-orange-50/30 font-mono">
                                                                               {' '}
                                        {row.fim}                               
                                             {' '}
                                      </td>
                                                                           {' '}
                                      <td className="border-r p-2 text-gray-600 bg-white">
                                                                               {' '}
                                        {row.local}                             
                                               {' '}
                                      </td>
                                                                           {' '}
                                      <td
                                        className={`border-r p-1 text-center bg-gray-50 ${bottomBorderClass}`}
                                      >
                                                                               {' '}
                                        <button
                                          onClick={() =>
                                            handleTransfer(
                                              [row.id],
                                              targetTransferPeriod
                                            )
                                          }
                                          className="p-1 rounded hover:bg-blue-200 text-blue-600"
                                          title={`Mover para ${targetTransferPeriod}º Período`}
                                        >
                                                                               
                                              <ArrowLeftRight size={14} />     
                                                                           {' '}
                                        </button>
                                                                             {' '}
                                      </td>
                                                                           {' '}
                                      {index === 0 && (
                                        <>
                                                                               
                                             {' '}
                                          <td
                                            className={`border-r border-l-4 border-l-black p-0 text-center ${
                                              isFalta
                                                ? 'bg-red-200'
                                                : 'bg-red-50'
                                            } align-middle ${bottomBorderClass}`}
                                            rowSpan={groupRows.length}
                                          >
                                                                               
                                                   {' '}
                                            <div className="flex flex-col items-center justify-center gap-1 h-full w-full p-1">
                                                                               
                                                         {' '}
                                              <span
                                                className={`font-bold ${
                                                  isFalta
                                                    ? 'text-red-800'
                                                    : 'text-red-600'
                                                }`}
                                              >
                                                                               
                                                                {row.chapa}     
                                                                               
                                                       {' '}
                                              </span>
                                                                               
                                                         {' '}
                                              {isFalta && (
                                                <span className="text-[9px] text-red-700 font-bold uppercase">
                                                                               
                                                                      {isFalta} 
                                                                               
                                                                 {' '}
                                                </span>
                                              )}
                                                                               
                                                         {' '}
                                              <button
                                                onClick={() =>
                                                  handleTransfer(
                                                    groupIds,
                                                    targetTransferPeriod
                                                  )
                                                }
                                                className="text-[9px] bg-white border border-gray-300 px-1 rounded flex items-center gap-1 hover:bg-gray-100 text-gray-500"
                                              >
                                                                               
                                                               {' '}
                                                <Repeat size={8} /> Mover Tudo  
                                                                               
                                                           {' '}
                                              </button>
                                                                               
                                                       {' '}
                                            </div>
                                                                               
                                                 {' '}
                                          </td>
                                                                               
                                             {' '}
                                          <td
                                            className={`border-r p-0 align-middle ${bottomBorderClass}`}
                                            rowSpan={groupRows.length}
                                          >
                                                                               
                                                   {' '}
                                            <div className="relative w-full h-full">
                                                                               
                                                         {' '}
                                              <input
                                                type="text"
                                                list="motoristas-list"
                                                className={`w-full h-10 px-2 outline-none bg-transparent cursor-pointer font-bold ${
                                                  isDup
                                                    ? 'text-red-600'
                                                    : 'text-green-800'
                                                } placeholder-gray-400 text-sm`}
                                                placeholder="Digite..."
                                                value={assigned}
                                                onChange={(e) =>
                                                  handleGroupAssign(
                                                    groupIds,
                                                    e.target.value.toUpperCase()
                                                  )
                                                }
                                              />
                                                                               
                                                       {' '}
                                            </div>
                                                                               
                                                 {' '}
                                          </td>
                                                                               
                                             {' '}
                                          <td
                                            className={`border-r p-2 text-center text-[10px] align-middle ${statusColor} ${bottomBorderClass}`}
                                            rowSpan={groupRows.length}
                                          >
                                                                               
                                                    {statusText}               
                                                                     {' '}
                                          </td>
                                                                               
                                           {' '}
                                        </>
                                      )}
                                                                         {' '}
                                    </tr>
                                  );
                                })}
                                                             {' '}
                              </React.Fragment>
                            );
                          })}
                                                 {' '}
                        </React.Fragment>
                      );
                    })
                  )}
                                 {' '}
                </tbody>
                             {' '}
              </table>
                         {' '}
            </div>
                     {' '}
          </>
        )}
             {' '}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-gray-100 font-sans border border-gray-300 shadow-xl rounded-lg overflow-hidden max-w-6xl mx-auto my-8 relative">
           {' '}
      <div className="bg-[#188038] text-white px-4 py-3 flex items-center justify-between">
               {' '}
        <div className="flex items-center gap-4">
                   {' '}
          <div className="bg-white p-1 rounded-sm">
                        <FileSpreadsheet size={24} className="text-[#188038]" />
                     {' '}
          </div>
                   {' '}
          <div>
                       {' '}
            <h1 className="text-lg font-bold leading-tight">
                            Gestão de Escala Diária            {' '}
            </h1>
                       {' '}
            <div className="text-xs opacity-80 flex items-center gap-2">
                            <Database size={10} /> Base de Dados Conectada      
                   {' '}
            </div>
                     {' '}
          </div>
                 {' '}
        </div>
               {' '}
        <div className="flex items-center gap-3 bg-[#13602a] p-1.5 rounded-lg border border-[#3aa75f]">
                   {' '}
          <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded cursor-pointer hover:bg-white/20">
                        <Calendar size={16} className="text-white" />
                       {' '}
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-white font-bold outline-none text-sm cursor-pointer [&::-webkit-calendar-picker-indicator]:invert"
            />
                     {' '}
          </div>
                               <div className="w-px h-6 bg-white/30"></div>
                                 
          <input
            className="bg-white/10 text-white text-xs p-1.5 rounded placeholder-white/50 w-28 outline-none border border-transparent focus:border-white/50 transition-colors"
            placeholder="Seu Nome"
            title="Identifique-se para o log"
            value={operatorName}
            onChange={(e) => setOperatorName(e.target.value)}
          />
                    <div className="w-px h-6 bg-white/30"></div>               
             {' '}
          <button
            onClick={() => setShowLogs(true)}
            className="flex items-center justify-center p-1.5 rounded hover:bg-white/10 transition-colors text-white"
            title="Ver Logs de Alteração"
          >
                        <ClipboardList size={18} />         {' '}
          </button>
                               <div className="w-px h-6 bg-white/30"></div>     
             {' '}
          <button
            onClick={fetchHistory}
            disabled={loadingHistory}
            className="flex items-center gap-2 px-3 py-1.5 rounded font-bold text-sm bg-blue-700 text-white hover:bg-blue-600 transition-all shadow-sm"
          >
                        <History size={16} />{' '}
            {loadingHistory ? '...' : 'Histórico'}         {' '}
          </button>
                    <div className="w-px h-6 bg-white/30"></div>         {' '}
          <button
            onClick={handleSave}
            disabled={!dataLoaded || isSaving}
            className={`flex items-center gap-2 px-4 py-1.5 rounded font-bold text-sm transition-all ${
              isSaving
                ? 'bg-yellow-500 text-black'
                : 'bg-white text-[#188038] hover:bg-gray-100 shadow-sm'
            }`}
          >
                        <Save size={16} /> {isSaving ? 'Salvando...' : 'SALVAR'}
                     {' '}
          </button>
                 {' '}
        </div>
             {' '}
      </div>
           {' '}
      {lastSaved && (
        <div className="bg-yellow-100 text-yellow-800 text-[10px] px-4 py-1 text-right border-b border-yellow-200">
                    Última sincronização: <strong>{lastSaved}</strong>       {' '}
        </div>
      )}
                 {' '}
      {showLogs && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
                   {' '}
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-md max-h-[80%] flex flex-col">
                       {' '}
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-lg">
                           {' '}
              <h3 className="font-bold text-lg text-gray-700 flex items-center gap-2">
                               {' '}
                <ClipboardList size={20} className="text-blue-600" /> Logs de
                Alteração              {' '}
              </h3>
                           {' '}
              <button
                onClick={() => setShowLogs(false)}
                className="p-1 hover:bg-gray-200 rounded-full text-gray-400 transition-colors"
              >
                                <X size={20} />             {' '}
              </button>
                         {' '}
            </div>
                       {' '}
            <div className="overflow-auto p-0 flex-1">
                             {' '}
              {logs.length === 0 ? (
                <div className="p-8 text-center text-gray-400 text-sm">
                  Nenhum registro de alteração ainda.
                </div>
              ) : (
                <table className="w-full text-sm text-left">
                                         {' '}
                  <thead className="bg-gray-100 text-gray-600 font-semibold sticky top-0">
                                               {' '}
                    <tr>
                                                     {' '}
                      <th className="p-3 border-b">Data/Hora</th>               
                                      <th className="p-3 border-b">Operador</th>
                                                     {' '}
                      <th className="p-3 border-b">Ação</th>                   
                             {' '}
                    </tr>
                                           {' '}
                  </thead>
                                         {' '}
                  <tbody>
                                               {' '}
                    {logs.map((log, idx) => (
                      <tr key={idx} className="border-b hover:bg-gray-50">
                                                           {' '}
                        <td className="p-3 text-gray-600">
                                                                 {' '}
                          {new Date(log.timestamp).toLocaleDateString('pt-BR')}{' '}
                          <br />                                       {' '}
                          <span className="text-xs text-gray-400">
                            {new Date(log.timestamp).toLocaleTimeString(
                              'pt-BR'
                            )}
                          </span>
                                                             {' '}
                        </td>
                                                           {' '}
                        <td className="p-3 font-bold text-gray-800">
                          {log.user}
                        </td>
                                                           {' '}
                        <td className="p-3 text-xs text-gray-500">
                          {log.action}
                        </td>
                                                       {' '}
                      </tr>
                    ))}
                                           {' '}
                  </tbody>
                                     {' '}
                </table>
              )}
                         {' '}
            </div>
                     {' '}
          </div>
                 {' '}
        </div>
      )}
           {' '}
      {showHistory && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                   {' '}
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-md max-h-[80%] flex flex-col animate-in fade-in zoom-in duration-200">
                       {' '}
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-lg">
                           {' '}
              <h3 className="font-bold text-lg text-gray-700 flex items-center gap-2">
                                <History size={20} className="text-blue-600" />{' '}
                Histórico de                 Escalas              {' '}
              </h3>
                           {' '}
              <button
                onClick={() => setShowHistory(false)}
                className="p-1 hover:bg-red-100 rounded-full text-gray-400 hover:text-red-500 transition-colors"
              >
                                <X size={20} />             {' '}
              </button>
                         {' '}
            </div>
                       {' '}
            <div className="overflow-auto p-2 flex-1">
                           {' '}
              {historyList.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                                    <p>Nenhuma escala salva encontrada.</p>     
                           {' '}
                </div>
              ) : (
                <div className="space-y-1">
                                   {' '}
                  {historyList.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSelectedDate(item.id);
                        setShowHistory(false);
                      }}
                      className={`p-3 rounded-lg cursor-pointer border border-transparent hover:border-blue-200 hover:bg-blue-50 transition-all group flex justify-between items-center ${
                        selectedDate === item.id
                          ? 'bg-blue-50 border-blue-200'
                          : ''
                      }`}
                    >
                                           {' '}
                      <div>
                                               {' '}
                        <div className="font-bold text-gray-800 flex items-center gap-2">
                                                   {' '}
                          <Calendar size={14} className="text-blue-500" />     
                                             {' '}
                          {new Date(item.id + 'T12:00:00').toLocaleDateString(
                            'pt-BR'
                          )}
                                                 {' '}
                        </div>
                                               {' '}
                        <div className="text-[10px] text-gray-400 mt-0.5 flex items-center gap-1">
                                                    <Clock size={10} /> Editado:{' '}
                                                   {' '}
                          {new Date(item.updatedAt).toLocaleString('pt-BR')}   
                                             {' '}
                        </div>
                                             {' '}
                      </div>
                                           {' '}
                      <ArrowRight
                        size={16}
                        className="text-gray-300 group-hover:text-blue-600 group-hover:translate-x-1 transition-all"
                      />
                                         {' '}
                    </div>
                  ))}
                                 {' '}
                </div>
              )}
                         {' '}
            </div>
                     {' '}
          </div>
                 {' '}
        </div>
      )}
           {' '}
      <div className="bg-[#f8f9fa] border-b border-gray-300 flex px-2 pt-2 overflow-x-auto">
               {' '}
        <div
          onClick={() => setActiveTab('BASE')}
          className={`px-4 py-2 text-xs font-bold cursor-pointer border-t-2 rounded-t-lg mr-1 whitespace-nowrap ${
            activeTab === 'BASE'
              ? 'bg-white border-[#188038] text-[#188038] shadow-sm'
              : 'border-transparent text-gray-500 hover:bg-gray-200'
          }`}
        >
                    1. BASE_PDF        {' '}
        </div>
               {' '}
        <div
          onClick={() => setActiveTab('INPUT')}
          className={`px-4 py-2 text-xs font-bold cursor-pointer border-t-2 rounded-t-lg mr-1 whitespace-nowrap ${
            activeTab === 'INPUT'
              ? 'bg-white border-[#188038] text-[#188038] shadow-sm'
              : 'border-transparent text-gray-500 hover:bg-gray-200'
          }`}
        >
                    2. INPUT        {' '}
        </div>
               {' '}
        <div
          onClick={() => setActiveTab('ESCALA_1')}
          className={`px-4 py-2 text-xs font-bold cursor-pointer border-t-2 rounded-t-lg mr-1 whitespace-nowrap ${
            activeTab === 'ESCALA_1'
              ? 'bg-white border-[#188038] text-[#188038] shadow-sm'
              : 'border-transparent text-gray-500 hover:bg-gray-200'
          }`}
        >
                    3. 1º Período        {' '}
        </div>
               {' '}
        <div
          onClick={() => setActiveTab('ESCALA_2')}
          className={`px-4 py-2 text-xs font-bold cursor-pointer border-t-2 rounded-t-lg mr-1 whitespace-nowrap ${
            activeTab === 'ESCALA_2'
              ? 'bg-white border-[#188038] text-[#188038] shadow-sm'
              : 'border-transparent text-gray-500 hover:bg-gray-200'
          }`}
        >
                    4. 2º Período        {' '}
        </div>
               {' '}
        <div
          onClick={() => setActiveTab('TC_FOLGA')}
          className={`px-4 py-2 text-xs font-bold cursor-pointer border-t-2 rounded-t-lg whitespace-nowrap ${
            activeTab === 'TC_FOLGA'
              ? 'bg-white border-[#188038] text-[#188038] shadow-sm'
              : 'border-transparent text-gray-500 hover:bg-gray-200'
          }`}
        >
                    5. Tc de Folga        {' '}
        </div>
               {' '}
        <div
          onClick={() => setActiveTab('FALTAS')}
          className={`px-4 py-2 text-xs font-bold cursor-pointer border-t-2 rounded-t-lg whitespace-nowrap ${
            activeTab === 'FALTAS'
              ? 'bg-white border-[#188038] text-[#188038] shadow-sm'
              : 'border-transparent text-gray-500 hover:bg-gray-200'
          }`}
        >
                    6. Faltas (cortados)        {' '}
        </div>
               {' '}
        <div
          onClick={() => setActiveTab('LOGS')}
          className={`px-4 py-2 text-xs font-bold cursor-pointer border-t-2 rounded-t-lg whitespace-nowrap flex items-center gap-1 ${
            activeTab === 'LOGS'
              ? 'bg-white border-[#188038] text-[#188038] shadow-sm'
              : 'border-transparent text-gray-500 hover:bg-gray-200'
          }`}
        >
                    <ClipboardList size={14} /> 7. Logs / Histórico        {' '}
        </div>
             {' '}
      </div>
           {' '}
      <div className="flex-1 bg-white overflow-auto relative flex flex-col">
                {activeTab === 'BASE' && renderBaseTab()}        {' '}
        {activeTab === 'INPUT' && renderInputTab()}        {' '}
        {activeTab === 'ESCALA_1' && renderEscalaTab(1)}        {' '}
        {activeTab === 'ESCALA_2' && renderEscalaTab(2)}        {' '}
        {activeTab === 'TC_FOLGA' && renderTcFolgaTab()}        {' '}
        {activeTab === 'FALTAS' && renderFaltasTab()}       {' '}
        {activeTab === 'LOGS' && renderLogsTab()}     {' '}
      </div>
         {' '}
    </div>
  );
};

export default App;
