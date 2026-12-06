// Ganha Mais - nova versao. Usa o MESMO banco de dados (Firebase), para nao perder cadastros, saldos e tarefas.
firebase.initializeApp({
  apiKey: "AIzaSyAjptAq1R1wWbvD5Wgv-OAFji9lyzyPGCg",
  authDomain: "ganha-mais-445e8.firebaseapp.com",
  databaseURL: "https://ganha-mais-445e8-default-rtdb.firebaseio.com",
  projectId: "ganha-mais-445e8",
  storageBucket: "ganha-mais-445e8.firebasestorage.app",
  messagingSenderId: "350630040262",
  appId: "1:350630040262:web:5ec5129578ac73431fbdc7"
});
const db = firebase.database();
const P_POR_REAL = 1000; // 1.000 pontos = R$ 1,00

let usuario = null;   // { id, nome, contato, pontos }
let tela = 'inicio';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reais = (p) => (Number(p || 0) / P_POR_REAL).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const normal = (s) => String(s || '').trim().toLowerCase();

// ---------- Entrar ----------
function telaEntrar(msg = '') {
  $('#app').innerHTML = `
    <div class="topo"><div class="marca"><div class="logo">G+</div>Ganha Mais</div></div>
    <h1>Entrar</h1>
    <p class="sub">Use o e-mail ou telefone e a senha da sua conta.</p>
    <div class="card login">
      <input id="contato" placeholder="E-mail ou telefone" autocomplete="username">
      <input id="senha" type="password" placeholder="Senha" autocomplete="current-password">
      <div class="erro" id="erro">${esc(msg)}</div>
      <button class="btn" id="btnEntrar">Entrar</button>
      <button class="btn sec" id="btnCriar" style="margin-top:10px;width:100%">Criar conta</button>
    </div>`;
  $('#btnEntrar').onclick = entrar;
  $('#btnCriar').onclick = telaCadastro;
}

async function entrar() {
  const contato = normal($('#contato').value);
  const senha = $('#senha').value;
  $('#erro').textContent = '';
  if (!contato || !senha) { $('#erro').textContent = 'Preencha os dois campos.'; return; }
  try {
    const snap = await db.ref('usuarios').once('value');
    let achado = null;
    snap.forEach(u => { const d = u.val() || {}; if (!achado && normal(d.contato) === contato) achado = { id: u.key, d }; });
    if (!achado) { $('#erro').textContent = 'Conta não encontrada.'; return; }
    if (String(achado.d.senha || '') !== senha) { $('#erro').textContent = 'Senha incorreta.'; return; }
    usuario = { id: achado.id, nome: achado.d.nome || 'Usuário', contato: achado.d.contato, pontos: Number(achado.d.pontos || 0) };
    try { localStorage.setItem('gm_login', JSON.stringify({ id: usuario.id })); } catch (e) {}
    iniciar();
  } catch (e) { $('#erro').textContent = 'Não deu para entrar. Tente de novo.'; }
}

// ---------- Início ----------
async function telaInicio() {
  const { lista, and, provas } = await carregarDados();
  const aprovadas = provas.filter(p => p.status === 'aprovado').length;
  $('#app').innerHTML = `
    <div class="topo">
      <div class="marca"><div class="logo">G+</div>Ganha Mais</div>
      <div style="display:flex;gap:8px;align-items:center">
        <div class="pill"><div><b>${Number(usuario.pontos).toLocaleString('pt-BR')}</b><small>≈ R$ ${reais(usuario.pontos)}</small></div></div>
        <div class="ico">🔔</div>
      </div>
    </div>
    <h1>Suas próximas conquistas</h1>
    <p class="sub">Faça tarefas, acumule pontos e acompanhe seus ganhos.</p>

    <div class="card">
      <div class="rot">Saldo disponível</div>
      <div class="valor">R$ ${reais(usuario.pontos)}</div>
      <div class="rot" style="margin:10px 0 14px">Saque a partir de R$ 10,00</div>
      <button class="btn" data-t="saque">Minha conta →</button>
    </div>

    <div class="grid">
      <div class="card"><div class="mini">${aprovadas}</div><div class="mini-l">Tarefas aprovadas</div></div>
      <div class="card"><div class="mini">${Number(usuario.pontos).toLocaleString('pt-BR')}</div><div class="mini-l">Pontos acumulados</div></div>
    </div>

    <h2 style="font-size:18px;margin:18px 0 10px">Tarefas disponíveis</h2>
    ${lista.length ? lista.map(t => tarefaCardHTML(t, and[t.key], statusDaTarefa(provas, t.key))).join('') : '<div class="card"><p class="sub" style="margin:0">Nenhuma tarefa disponível agora.</p></div>'}
  `;
}

// ---------- Criar conta ----------
function telaCadastro(msg = '') {
  $('#app').innerHTML = `
    <div class="topo"><div class="marca"><div class="logo">G+</div>Ganha Mais</div></div>
    <h1>Criar conta</h1>
    <p class="sub">Leva menos de um minuto. Depois você já entra no app.</p>
    <div class="card login">
      <input id="c-nome" placeholder="Nome completo" autocomplete="name">
      <input id="c-contato" placeholder="E-mail ou telefone" autocomplete="username">
      <input id="c-senha" type="password" placeholder="Senha (mínimo 6 caracteres)" autocomplete="new-password">
      <input id="c-codigo" placeholder="Código de convite (opcional)" autocomplete="off">
      <div class="erro" id="erro">${esc(msg)}</div>
      <button class="btn" id="btnCadastrar" style="width:100%">Criar minha conta</button>
      <button class="btn sec" id="btnVoltar" style="margin-top:10px;width:100%">Já tenho conta</button>
    </div>`;
  $('#btnVoltar').onclick = () => telaEntrar();
  $('#btnCadastrar').onclick = cadastrar;
}

function nomeValido(n) { return n.split(/\s+/).filter(Boolean).length >= 2 && n.length >= 5; }

async function cadastrar() {
  const nome = $('#c-nome').value.trim();
  const contato = normal($('#c-contato').value);
  const senha = $('#c-senha').value;
  $('#erro').textContent = '';
  if (!nomeValido(nome)) { $('#erro').textContent = 'Digite seu nome completo (nome e sobrenome).'; return; }
  if (!contato) { $('#erro').textContent = 'Digite seu e-mail ou telefone.'; return; }
  if (senha.length < 6) { $('#erro').textContent = 'A senha precisa ter pelo menos 6 caracteres.'; return; }
  try {
    const snap = await db.ref('usuarios').once('value');
    let existe = false;
    snap.forEach(u => { if (normal((u.val() || {}).contato) === contato) existe = true; });
    if (existe) { $('#erro').textContent = 'Já existe uma conta com este e-mail ou telefone.'; return; }
    const uid = db.ref('usuarios').push().key;
    await db.ref('usuarios/' + uid).set({
      nome: nome, contato: contato, senha: senha, pontos: 0,
      admin: contato === 'victormarinhovv@gmail.com', convidados: 0, ativos: 0,
      dataCadastro: firebase.database.ServerValue.TIMESTAMP
    });
    usuario = { id: uid, nome: nome, contato: contato, pontos: 0 };
    try { localStorage.setItem('gm_login', JSON.stringify({ id: uid })); } catch (e) {}
    mostrar('inicio');
  } catch (e) { $('#erro').textContent = 'Não deu para criar a conta. Tente de novo.'; }
}

// ---------- Tarefas ----------
const MIN = 60000;
function tarefaCardHTML(t, andamentoDaTarefa) {
  const esgotada = t.vagas && (Number(t.usadas) || 0) >= Number(t.vagas);
  const emAndamento = andamentoDaTarefa && Date.now() <= andamentoDaTarefa.fim;
  const botao = esgotada ? '<button class="btn sec" disabled>Limite atingido</button>'
    : emAndamento ? '<button class="btn sec" disabled>Em andamento</button>'
    : `<button class="btn" data-fazer="${esc(t.key)}">Fazer +${Number(t.pontos || 0)}</button>`;
  return `
    <div class="card tarefa">
      <div style="min-width:0">
        <div>${t.selo ? `<span class="tag verde">${esc(t.selo)}</span>` : ''}<span class="tag">${esc(t.nivel || 'Fácil')}</span>${t.vagas ? `<span class="tag">${esc(t.vagas)} vagas</span>` : ''}</div>
        <h3>${esc(t.titulo || 'Tarefa')}</h3>
        <p>${esc(t.descricao || '')}</p>
      </div>
      <div>${botao}</div>
    </div>`;
}


let abaTarefas = 'tarefas';

function abasHTML() {
  return `<div class="abas">
    <button class="aba ${abaTarefas === 'tarefas' ? 'on' : ''}" data-aba="tarefas">Minhas tarefas</button>
    <button class="aba ${abaTarefas === 'pedidos' ? 'on' : ''}" data-aba="pedidos">Meus pedidos</button>
  </div>`;
}

async function carregarDados() {
  const [tSnap, aSnap, pSnap] = await Promise.all([
    db.ref('tarefas').once('value'),
    db.ref('usuarios/' + usuario.id + '/andamento').once('value'),
    db.ref('provas').orderByChild('uid').equalTo(usuario.id).once('value')
  ]);
  const lista = [];
  tSnap.forEach(t => { const v = t.val() || {}; if (v.ativa !== false) lista.push({ key: t.key, ...v }); });
  lista.reverse();
  const and = {};
  aSnap.forEach(a => { and[a.key] = a.val() || {}; });
  const provas = [];
  pSnap.forEach(p => { provas.push({ key: p.key, ...(p.val() || {}) }); });
  provas.sort((x, y) => (Number(y.data) || 0) - (Number(x.data) || 0));
  return { lista, and, provas };
}

// tarefa que ja tem print enviado (pendente ou aprovada) nao aparece mais em andamento
function statusDaTarefa(provas, tid) {
  const p = provas.find(x => x.tarefaId === tid && x.status !== 'rejeitado');
  return p ? p.status : null;
}

async function telaTarefas() {
  const { lista, and, provas } = await carregarDados();
  const agora = Date.now();
  let corpo = '';
  if (abaTarefas === 'tarefas') {
    const ativos = Object.keys(and).filter(k => and[k].fim && agora <= and[k].fim && !statusDaTarefa(provas, k));
    const emAndamentoHTML = ativos.length ? `
      <h2 style="font-size:18px;margin:6px 0 10px">Em andamento</h2>
      ${ativos.map(k => {
        const min = Math.max(1, Math.ceil((and[k].fim - agora) / MIN));
        return `<div class="card tarefa"><div><h3>${esc(and[k].titulo || 'Tarefa')}</h3><p>Faltam ${min} min · +${Number(and[k].pontos || 0)} pontos</p></div><button class="btn" data-print="${esc(k)}" data-titulo="${esc(and[k].titulo || '')}" data-pontos="${Number(and[k].pontos || 0)}">Enviar print</button></div>`;
      }).join('')}` : '';
    corpo = `${emAndamentoHTML}
      <h2 style="font-size:18px;margin:14px 0 10px">Disponíveis</h2>
      ${lista.length ? lista.map(t => tarefaCardHTML(t, and[t.key], statusDaTarefa(provas, t.key))).join('') : '<div class="card"><p class="sub" style="margin:0">Nenhuma tarefa disponível agora.</p></div>'}`;
  } else {
    corpo = pedidosHTML(provas, and, lista, agora);
  }
  $('#app').innerHTML = `
    <div class="topo"><div class="marca"><div class="logo">G+</div>Ganha Mais</div></div>
    <h1>Tarefas</h1>
    <p class="sub">Escolha uma tarefa, faça no tempo indicado e envie o comprovante.</p>
    ${abasHTML()}
    ${corpo}`;
}

function pedidosHTML(provas, and, lista, agora) {
  const nomeTarefa = (tid, titulo) => titulo || (lista.find(t => t.key === tid) || {}).titulo || 'Tarefa';
  const quando = (ts) => ts ? new Date(Number(ts)).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const revisao = provas.filter(p => p.status === 'pendente');
  const pagas = provas.filter(p => p.status === 'aprovado');
  const total = pagas.reduce((s, p) => s + (Number(p.pontos) || 0), 0);
  const expiradas = Object.keys(and).filter(k => and[k].fim && agora > and[k].fim && !statusDaTarefa(provas, k));

  const linha = (titulo, pontos, data, rotulo, classe) => `
    <div class="card pedido"><div style="min-width:0"><h3>${esc(titulo)}</h3><p>${quando(data)}</p></div>
    <div style="text-align:right"><div style="font-weight:800;color:#fff">+${Number(pontos || 0)}</div><span class="st ${classe}">${rotulo}</span></div></div>`;

  let html = `<div class="total">Você já ganhou <b>R$ ${reais(total)}</b> com tarefas aprovadas.</div>`;
  if (revisao.length) {
    html += '<h2 style="font-size:18px;margin:6px 0 10px">Em revisão</h2>';
    html += revisao.map(p => linha(nomeTarefa(p.tarefaId, p.tarefaNome), p.pontos, p.data, 'Em revisão (até 24 h)', 'rev')).join('');
  }
  if (expiradas.length) {
    html += '<h2 style="font-size:18px;margin:14px 0 10px">Expiradas</h2>';
    html += expiradas.map(k => linha(and[k].titulo || 'Tarefa', and[k].pontos, and[k].fim, 'Expirada', 'exp')).join('');
  }
  html += '<h2 style="font-size:18px;margin:14px 0 10px">Histórico</h2>';
  const hist = provas.filter(p => p.status !== 'pendente');
  html += hist.length ? hist.map(p => linha(nomeTarefa(p.tarefaId, p.tarefaNome), p.pontos, p.data,
      p.status === 'aprovado' ? 'Pago' : 'Rejeitado', p.status === 'aprovado' ? 'pago' : 'rej')).join('')
    : '<div class="card"><p class="sub" style="margin:0">Nenhuma tarefa concluída ainda.</p></div>';
  return html;
}

function tarefaCardHTML(t, andamentoDaTarefa, status) {
  const esgotada = t.vagas && (Number(t.usadas) || 0) >= Number(t.vagas);
  const emAndamento = andamentoDaTarefa && Date.now() <= andamentoDaTarefa.fim && !status;
  let botao;
  if (status === 'pendente') botao = '<button class="btn sec" disabled>Em revisão</button>';
  else if (status === 'aprovado') botao = '<button class="btn sec" disabled>Concluída</button>';
  else if (esgotada) botao = '<button class="btn sec" disabled>Limite atingido</button>';
  else if (emAndamento) botao = '<button class="btn sec" disabled>Em andamento</button>';
  else if (andamentoDaTarefa && andamentoDaTarefa.fim && Date.now() > andamentoDaTarefa.fim) botao = '<button class="btn sec" disabled>Expirada</button>';
  else botao = `<button class="btn" data-fazer="${esc(t.key)}">Fazer +${Number(t.pontos || 0)}</button>`;
  return `
    <div class="card tarefa">
      <div style="min-width:0">
        <div>${t.selo ? `<span class="tag verde">${esc(t.selo)}</span>` : ''}<span class="tag">${esc(t.nivel || 'Fácil')}</span>${t.vagas ? `<span class="tag">${esc(t.vagas)} vagas</span>` : ''}</div>
        <h3>${esc(t.titulo || 'Tarefa')}</h3>
        <p>${esc(t.descricao || '')}</p>
      </div>
      <div>${botao}</div>
    </div>`;
}

// ---------- Enviar print ----------
function escolherPrint(tid, titulo, pontos) {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*';
  inp.onchange = () => { if (inp.files && inp.files[0]) enviarPrint(tid, titulo, pontos, inp.files[0]); };
  inp.click();
}

async function enviarPrint(tid, titulo, pontos, arquivo) {
  alert('Enviando o print...');
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(arquivo); });
    const escala = Math.min(1, 1080 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * escala); c.height = Math.round(img.height * escala);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
    let urlFoto = c.toDataURL('image/jpeg', 0.7);
    try {
      const ref = firebase.storage().ref('comprovantes/' + usuario.id + '/' + Date.now() + '.jpg');
      await ref.put(blob, { contentType: 'image/jpeg' });
      urlFoto = await ref.getDownloadURL();
    } catch (e) { /* se a foto nao subir para o armazenamento, guarda a versao pequena no registro */ }
    await db.ref('provas').push({
      uid: usuario.id, nome: usuario.nome, tarefaId: tid, tarefaNome: String(titulo || '').slice(0, 120),
      pontos: Number(pontos) || 0, urlFoto: urlFoto, status: 'pendente',
      data: firebase.database.ServerValue.TIMESTAMP
    });
    try { await db.ref('tarefas/' + tid + '/usadas').transaction(v => (Number(v) || 0) + 1); } catch (e) {}
    alert('Print enviado! Sua tarefa vai para revisão (até 24 horas).');
    telaTarefas();
  } catch (e) { alert('Não deu para enviar o print. Tente de novo.'); }
}

async function fazerTarefa(tid) {
  try {
    const t = (await db.ref('tarefas/' + tid).once('value')).val();
    if (!t) { alert('Essa tarefa não existe mais.'); return; }
    if (t.vagas && (Number(t.usadas) || 0) >= Number(t.vagas)) { alert('Limite de pessoas atingido para esta tarefa.'); return; }
    const ref = db.ref('usuarios/' + usuario.id + '/andamento/' + tid);
    const a = (await ref.once('value')).val();
    if (a && a.fim && Date.now() > a.fim) { alert('O tempo desta tarefa acabou.'); return; }
    if (!a) {
      const tempo = Math.max(1, Number(t.tempoMin) || 30);
      await ref.set({ tarefaId: tid, titulo: t.titulo || 'Tarefa', pontos: Number(t.pontos) || 0, inicio: Date.now(), fim: Date.now() + tempo * MIN });
    }
    telaTarefas();
  } catch (e) { alert('Não deu para começar a tarefa. Tente de novo.'); }
}

// ---------- Outras telas (em construção nesta primeira etapa) ----------
function telaSimples(titulo, texto) {
  $('#app').innerHTML = `<div class="topo"><div class="marca"><div class="logo">G+</div>Ganha Mais</div></div>
    <h1>${esc(titulo)}</h1><div class="card"><p class="sub" style="margin:0">${esc(texto)}</p></div>`;
}

// ---------- Navegação ----------
function mostrar(t) {
  tela = t;
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('ativo', b.dataset.t === t));
  if (!usuario) return telaEntrar();
  if (t === 'inicio') return telaInicio();
  if (t === 'tarefas') return telaTarefas();
  if (t === 'extrato') return telaSimples('Extrato', 'Em construção.');
  if (t === 'saque') return telaSimples('Saque', 'Em construção.');
  if (t === 'perfil') return telaSimples('Perfil', usuario.nome + ' · ' + usuario.contato);
}

document.addEventListener('click', (e) => {
  const ab = e.target.closest('[data-aba]');
  if (ab) { abaTarefas = ab.dataset.aba; return telaTarefas(); }
  const pr = e.target.closest('[data-print]');
  if (pr) return escolherPrint(pr.dataset.print, pr.dataset.titulo, pr.dataset.pontos);
  const n = e.target.closest('.nav button');
  if (n) return mostrar(n.dataset.t);
  const t = e.target.closest('[data-t]');
  if (t && t.dataset.t) return mostrar(t.dataset.t);
  const f = e.target.closest('[data-fazer]');
  if (f) return fazerTarefa(f.dataset.fazer);
});

// ---------- Início do app ----------
async function iniciar() {
  try {
    if (!usuario) {
      const salvo = JSON.parse(localStorage.getItem('gm_login') || 'null');
      if (salvo && salvo.id) {
        const s = (await db.ref('usuarios/' + salvo.id).once('value')).val();
        if (s) usuario = { id: salvo.id, nome: s.nome || 'Usuário', contato: s.contato, pontos: Number(s.pontos || 0) };
      }
    }
  } catch (e) {}
  mostrar(tela);
}
iniciar();
