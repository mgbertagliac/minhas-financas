/* ============================================================
   Minhas Finanças — lógica do aplicativo
   ============================================================ */
(() => {
'use strict';

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const HOJE = ymd(new Date());
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const ym = s => s.slice(0, 7);
const diasNoMes = (y, m) => new Date(y, m, 0).getDate();               // m de 1 a 12
const addM = (k, n) => { const [y, m] = k.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const addMData = (s, n) => { const d = pd(s); const t = new Date(d.getFullYear(), d.getMonth() + n, 1); return ymd(new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), diasNoMes(t.getFullYear(), t.getMonth() + 1)))); };
const addDias = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const rotMes = k => { const [y, m] = k.split('-'); return MESES[m - 1] + '/' + y; };
const rotMesLongo = k => { const [y, m] = k.split('-'); return MESES_LONGOS[m - 1] + ' de ' + y; };
const rotData = s => { const [y, m, d] = s.split('-'); return d + '/' + m + '/' + y; };
const r2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
const num = v => { const t = String(v ?? ''); const x = /R\$|%|,|US\$|€|£| L$/.test(t) ? parseValorBR(t.replace(/%|US\$|€|£| L$/g, '')) : parseFloat(t); return isFinite(x) ? x : 0; };
const int = v => Math.max(0, parseInt(String(v ?? '').replace(/\D/g, ''), 10) || 0); // aceita "8.702"
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
let PRIVADO = false;
try { PRIVADO = localStorage.getItem('mf.privado') === '1'; } catch (e) { /* sem armazenamento */ }
const dinheiro = v => PRIVADO ? 'R$ •••••' : BRL.format(v || 0);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- máscaras: os campos se formatam sozinhos enquanto você digita ----------
   data-m: dinheiro (R$ 1.234,56) · moeda (US$ 20,00) · cot (R$ 5,4500) · pct (3,50 %) · int (só números, com mínimo/máximo) · dig (só dígitos) */
const PREFIXO_MOEDA = { USD: 'US$', EUR: '€', GBP: '£' };
function fmtMasc(tipo, v, prefixo) {
  const casas = tipo === 'cot' ? 4 : tipo === 'lt' ? 3 : 2;
  const s = Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const neg = v < 0 ? '-' : '';
  if (tipo === 'dinheiro') return neg + 'R$ ' + s;
  if (tipo === 'cot') return 'R$ ' + s;
  if (tipo === 'moeda') return (prefixo ? prefixo + ' ' : '') + s;
  if (tipo === 'pct') return s + ' %';
  if (tipo === 'lt') return s + ' L';
  if (tipo === 'n2') return s;
  return String(v);
}
/* campos com pontuação fixa: placa, Renavam, CNPJ, CPF, CEP, telefone */
const MASC_TXT = {
  // Mercosul (ABC1D23, sem traço) ou antiga (ABC-1234): decide pelo 5º caractere
  placa: v => { const t = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7); if (t.length >= 5 && /[A-Z]/.test(t[4])) return t; return t.length > 3 ? t.slice(0, 3) + '-' + t.slice(3) : t; },
  renavam: v => { const d = String(v || '').replace(/\D/g, '').slice(0, 11); return d.length > 10 ? d.slice(0, 10) + '-' + d.slice(10) : d; },
  cnpj: v => { const d = String(v || '').replace(/\D/g, '').slice(0, 14); return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2'); },
  cpf: v => { const d = String(v || '').replace(/\D/g, '').slice(0, 11); return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'); },
  cep: v => { const d = String(v || '').replace(/\D/g, '').slice(0, 8); return d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; },
  tel: v => { const d = String(v || '').replace(/\D/g, '').slice(0, 11); if (d.length <= 2) return d.length ? '(' + d : ''; const m = d.length > 10 ? 5 : 4; return `(${d.slice(0, 2)}) ${d.slice(2, 2 + m)}${d.length > 2 + m ? '-' + d.slice(2 + m) : ''}`; }
};
// dígitos verificadores
function cpfValido(d) { d = String(d).replace(/\D/g, ''); if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false; for (const t of [9, 10]) { let s = 0; for (let i = 0; i < t; i++) s += d[i] * (t + 1 - i); if (((s * 10) % 11) % 10 != d[t]) return false; } return true; }
function cnpjValido(d) { d = String(d).replace(/\D/g, ''); if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false; const calc = n => { let s = 0, p = n - 7; for (let i = 0; i < n; i++) { s += d[i] * p--; if (p < 2) p = 9; } const r = s % 11; return r < 2 ? 0 : 11 - r; }; return calc(12) == d[12] && calc(13) == d[13]; }
const PH_TXT = { placa: 'ABC1D23', renavam: '0000000000-0', cnpj: '00.000.000/0000-00', cpf: '000.000.000-00', cep: '00000-000', tel: '(00) 00000-0000' };
const fmtPlaca = p => MASC_TXT.placa(p);
const ehMercosul = p => /^[A-Z]{3}\d[A-Z]\d{2}$/.test(String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
const placaHtml = p => p ? `<span class="placa-br ${ehMercosul(p) ? 'merc' : 'ant'}" title="${ehMercosul(p) ? 'Placa Mercosul' : 'Placa antiga'}">${esc(fmtPlaca(p))}</span>` : '';
// campo de placa com escolha Mercosul / antiga (converte sozinho: 5º caractere 0-9 ↔ A-J)
function campoPlaca(valor, extra = '') {
  const merc = valor ? ehMercosul(valor) : true;
  return `<div class="grupo-placa"><div class="seg w-100 mb-2" role="group" aria-label="Tipo de placa"><button type="button" class="seg-btn flex-fill ${merc ? 'ativo' : ''}" data-tplaca="merc">Mercosul</button><button type="button" class="seg-btn flex-fill ${merc ? '' : 'ativo'}" data-tplaca="ant">Antiga</button></div>${campoM('placa', 'placa', valor || '', `placeholder="${merc ? 'ABC1D23' : 'ABC-1234'}" ${extra}`)}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-tplaca]'); if (!b) return;
  const g = b.closest('.grupo-placa'), inp = g.querySelector('[name=placa]'), merc = b.dataset.tplaca === 'merc';
  g.querySelectorAll('[data-tplaca]').forEach(x => x.classList.toggle('ativo', x === b));
  inp.placeholder = merc ? 'ABC1D23' : 'ABC-1234';
  const t = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (t.length >= 5) { const c5 = t[4]; let n = c5;
    if (merc && /\d/.test(c5)) n = 'ABCDEFGHIJ'[Number(c5)];
    if (!merc && /[A-J]/.test(c5)) n = String('ABCDEFGHIJ'.indexOf(c5));
    inp.value = MASC_TXT.placa(t.slice(0, 4) + n + t.slice(5)); inp.dispatchEvent(new Event('input', { bubbles: true })); }
});
document.addEventListener('input', e => {
  const inp = e.target; if (!inp.matches || !inp.matches('.grupo-placa [name=placa]')) return;
  const t = inp.value.replace(/[^A-Z0-9]/gi, ''); if (t.length < 5) return;
  const merc = /[A-Z]/i.test(t[4]); inp.closest('.grupo-placa').querySelectorAll('[data-tplaca]').forEach(x => x.classList.toggle('ativo', (x.dataset.tplaca === 'merc') === merc));
});
function campoM(tipo, nome, valor, extra = '') {
  if (MASC_TXT[tipo]) return `<input class="form-control mascara" data-m="${tipo}" name="${nome}" type="text" inputmode="${tipo === 'placa' ? 'text' : 'numeric'}" autocomplete="off" ${tipo === 'placa' ? 'autocapitalize="characters"' : ''} maxlength="${tipo === 'placa' ? 8 : PH_TXT[tipo].length}" ${/placeholder=/.test(extra) ? '' : `placeholder="${PH_TXT[tipo]}"`} value="${esc(valor ? MASC_TXT[tipo](valor) : '')}" ${extra}>`;
  const vazio = valor === '' || valor == null || (typeof valor === 'number' && isNaN(valor));
  if (tipo === 'km') return `<input class="form-control mascara" data-m="km" name="${nome}" type="text" inputmode="numeric" autocomplete="off" ${/placeholder=/.test(extra) ? '' : 'placeholder="0 km"'} value="${valor === '' || valor == null ? '' : Number(valor).toLocaleString('pt-BR')}" ${extra.replace(/maxlength="\d+"/, '')}>`;
  const ph = { dinheiro: 'R$ 0,00', moeda: '0,00', cot: 'R$ 0,0000', pct: '0,00 %', lt: '0,000 L', n2: '0,00', int: '', dig: '' }[tipo];
  const v = vazio ? '' : (tipo === 'int' || tipo === 'dig' ? String(valor) : fmtMasc(tipo, Number(valor), (extra.match(/data-prefixo="([^"]*)"/) || [])[1]));
  return `<input class="form-control mascara" data-m="${tipo}" name="${nome}" type="text" inputmode="numeric" autocomplete="off" ${/placeholder=/.test(extra) ? '' : `placeholder="${ph}"`} value="${esc(v)}" ${extra}>`;
}
function setM(el, v) { el.value = v === '' || v == null ? '' : fmtMasc(el.dataset.m, v, el.dataset.prefixo); }
function aplicarMascara(el) {
  const t = el.dataset.m;
  if (MASC_TXT[t]) { el.value = MASC_TXT[t](el.value); return; }
  if (t === 'km') { const d = el.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 7); el.value = d ? Number(d).toLocaleString('pt-BR') : ''; return; }
  if (t === 'int' || t === 'dig') { let d = el.value.replace(/\D/g, ''); if (el.maxLength > 0) d = d.slice(0, el.maxLength); el.value = d; return; }
  const neg = el.dataset.neg != null && /-/.test(el.value);
  const dig = el.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!dig) { el.value = neg ? '-' : ''; return; }
  const casas = t === 'cot' ? 4 : t === 'lt' ? 3 : 2;
  const n = parseInt(dig.slice(-15), 10) / Math.pow(10, casas);
  el.value = fmtMasc(t, neg ? -n : n, el.dataset.prefixo);
  const fim = t === 'pct' || t === 'lt' ? el.value.length - 2 : el.value.length;
  try { el.setSelectionRange(fim, fim); } catch (e) { /* ignora */ }
}

/* Tabela Price: valor da parcela */
const pmt = (pv, i, n) => i > 0 ? pv * i / (1 - Math.pow(1 + i, -n)) : pv / n;
/* divide um valor em n parcelas (com juros compostos mensais, ou sem juros com ajuste de centavos na última) */
function dividir(total, n, jurosMes) {
  n = Math.max(1, n | 0);
  if (n === 1 && !(jurosMes > 0)) return [r2(total)];
  if (jurosMes > 0) { const p = r2(pmt(total, jurosMes, n)); return Array(n).fill(p); }
  const p = Math.floor(total * 100 / n) / 100;
  const arr = Array(n).fill(p); arr[n - 1] = r2(total - p * (n - 1)); return arr;
}

/* ---------- regras de cartão ---------- */
// Compras a partir do dia de fechamento entram na fatura seguinte. A chave da fatura é o mês de fechamento (AAAA-MM).
function faturaDaCompra(c, data) { const d = pd(data); let k = ym(data); if (d.getDate() >= c.dia_fechamento) k = addM(k, 1); return k; }
function fechamento(c, k) { const [y, m] = k.split('-').map(Number); return k + '-' + pad(Math.min(c.dia_fechamento, diasNoMes(y, m))); }
function vencimento(c, k) { const kv = c.dia_vencimento <= c.dia_fechamento ? addM(k, 1) : k; const [y, m] = kv.split('-').map(Number); return kv + '-' + pad(Math.min(c.dia_vencimento, diasNoMes(y, m))); }
function faturaQueVenceEm(c, mes) { return c.dia_vencimento <= c.dia_fechamento ? addM(mes, -1) : mes; }

/* ---------- acesso a dados ---------- */
/* desenho (ícone) de cada categoria */
const ICONE_CAT = { 'ajuste de saldo': 'bi-sliders', 'alimentacao': 'bi-cup-hot', 'mercado': 'bi-cart3', 'moradia': 'bi-house-door', 'contas da casa': 'bi-lightning-charge', 'transporte': 'bi-bus-front', 'veiculos': 'bi-car-front',
  'saude': 'bi-heart-pulse', 'plano de saude': 'bi-shield-plus', 'plano odontologico': 'bi-emoji-smile', 'consultas': 'bi-clipboard2-pulse', 'exames': 'bi-droplet-half', 'hospital': 'bi-hospital', 'cirurgias': 'bi-bandaid', 'procedimentos': 'bi-heart-pulse', 'dentista': 'bi-emoji-smile', 'farmacia': 'bi-capsule', 'educacao': 'bi-mortarboard', 'lazer': 'bi-film', 'compras': 'bi-bag', 'assinaturas': 'bi-collection-play', 'renegociacao': 'bi-arrow-left-right', 'juros e encargos': 'bi-percent',
  'taxas e iof': 'bi-receipt', 'impostos e taxas': 'bi-bank2', 'outros': 'bi-three-dots', 'salario': 'bi-briefcase', 'aluguel recebido': 'bi-key', 'beneficios (vr/va)': 'bi-basket2', 'adiantamento / vale': 'bi-skip-forward',
  '13º salario e ferias': 'bi-gift', 'horas extras e comissoes': 'bi-clock-history', 'renda extra': 'bi-plus-circle', 'reembolso': 'bi-arrow-return-left',
  'combustivel': 'bi-fuel-pump', 'celular e internet': 'bi-phone', 'vestuario': 'bi-handbag', 'beleza e cuidados': 'bi-scissors', 'academia e esportes': 'bi-trophy', 'pets': 'bi-heart',
  'viagens': 'bi-airplane', 'presentes e doacoes': 'bi-gift', 'filhos': 'bi-people', 'casa e manutencao': 'bi-tools', 'emprestimos e financiamentos': 'bi-bank', 'seguros': 'bi-shield-check',
  'investimentos': 'bi-graph-up-arrow', 'plr e bonus': 'bi-award', 'faturamento mei / pj': 'bi-building', 'rendimentos': 'bi-piggy-bank', 'restituicao de ir': 'bi-arrow-counterclockwise',
  'venda de bens': 'bi-tag', 'pensao': 'bi-person-heart', 'presentes recebidos': 'bi-gift', 'cashback e premios': 'bi-stars', 'fgts e seguro-desemprego': 'bi-safe' };
const PALAVRAS_ICONE = [[/pneu/, 'bi-pneu'], [/viag|passag|hotel/, 'bi-airplane'], [/roupa|vestu|calcad/, 'bi-handbag'], [/pet|cachorr|gato|vet/, 'bi-heart'], [/jogo|game/, 'bi-controller'], [/beleza|cabel|barbe|salao/, 'bi-scissors'],
  [/celular|telefon/, 'bi-phone'], [/internet|wifi/, 'bi-wifi'], [/agua/, 'bi-droplet'], [/farm|remed/, 'bi-capsule'], [/manut|reparo|obra|reforma/, 'bi-tools'], [/presente|doacao/, 'bi-gift'], [/lazer|passeio|cinema/, 'bi-film']];
let ICONES_USER = null; // ícones escolhidos pelo usuário (relido a cada render)
const ICONES_ESCOLHA = ['bi-cup-hot', 'bi-cart3', 'bi-basket2', 'bi-egg-fried', 'bi-house-door', 'bi-lightning-charge', 'bi-droplet', 'bi-wifi', 'bi-phone', 'bi-tv',
  'bi-car-front', 'bi-scooter', 'bi-pneu', 'bi-bus-front', 'bi-fuel-pump', 'bi-bicycle', 'bi-airplane', 'bi-heart-pulse', 'bi-capsule', 'bi-hospital', 'bi-emoji-smile',
  'bi-mortarboard', 'bi-book', 'bi-briefcase', 'bi-building', 'bi-bank2', 'bi-receipt', 'bi-credit-card', 'bi-piggy-bank', 'bi-cash-coin', 'bi-graph-up-arrow',
  'bi-gift', 'bi-handbag', 'bi-bag', 'bi-scissors', 'bi-controller', 'bi-film', 'bi-music-note-beamed', 'bi-camera', 'bi-tree', 'bi-heart',
  'bi-person', 'bi-people', 'bi-tools', 'bi-wrench', 'bi-laptop', 'bi-play-btn', 'bi-trophy', 'bi-cake2', 'bi-star', 'bi-tag'];
function iconeCategoria(nome) {
  const k = normTxt(nome);
  if (!ICONES_USER) { ICONES_USER = {}; try { DB.todos("SELECT nome, icone FROM categorias WHERE icone IS NOT NULL AND icone<>''").forEach(c => { ICONES_USER[normTxt(c.nome)] = c.icone; }); } catch (e) { /* banco ainda não aberto */ } }
  if (ICONES_USER[k]) return ICONES_USER[k];
  return iconeAuto(nome);
}
function iconeAuto(nome) {
  const k = normTxt(nome);
  if (ICONE_CAT[k]) return ICONE_CAT[k];
  for (const [re, ic] of PALAVRAS_ICONE) if (re.test(k)) return ic;
  const base = Object.keys(ICONE_CAT).find(x => k.startsWith(x)); return base ? ICONE_CAT[base] : 'bi-tag';
}
// cor da barra por intensidade: azul (pouco) → verde → laranja → vermelho (muito)
const corEscala = r => `hsl(${Math.round(200 - Math.min(1, Math.max(0, r)) * 192)} 72% 50%)`;
const corCategoria = nome => { let h = 0; for (const ch of normTxt(nome)) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h} 55% 45%)`; };
const icCat = (nome, tam = 26) => `<span class="ic-cat" style="--cc:${corCategoria(nome)};width:${tam}px;height:${tam}px;font-size:${Math.round(tam * 0.55)}px"><i class="bi ${iconeCategoria(nome)}"></i></span>`;
// listas para escolher: só os ativos + o item já gravado (editar algo antigo não troca a conta/cartão arquivado)
const idIncl = x => Number(x) || -1;
const contas = incl => DB.todos('SELECT * FROM contas WHERE ativo=1 OR id=? ORDER BY ativo DESC, nome', [idIncl(incl)]);
const cartoes = incl => DB.todos('SELECT * FROM cartoes WHERE ativo=1 OR id=? ORDER BY ativo DESC, nome', [idIncl(incl)]);
const todasContas = () => DB.todos('SELECT * FROM contas ORDER BY ativo DESC, nome');
const todosCartoes = () => DB.todos('SELECT * FROM cartoes ORDER BY ativo DESC, nome');
const marcaArq = x => x && !x.ativo ? ' (arquivado)' : '';
// arquivados continuam nos totais enquanto tiverem saldo / fatura ou parcelas a pagar
const contasNosTotais = () => todasContas().filter(a => a.ativo || Math.abs(saldoConta(a.id)) > 0.004);
const cartoesVivos = () => todosCartoes().filter(c => { if (c.ativo) return true; const st = situacaoCartao(c); return st.emAberto + st.futuro > 0.004; });
const cartao = id => DB.um('SELECT * FROM cartoes WHERE id=?', [id]);
const conta = id => DB.um('SELECT * FROM contas WHERE id=?', [id]);
const categorias = incl => DB.todos('SELECT * FROM categorias WHERE ativo=1 OR id=? ORDER BY nome', [idIncl(incl)]);
const todasCategorias = () => DB.todos('SELECT * FROM categorias ORDER BY nome');
const formas = () => DB.todos('SELECT * FROM formas_pagamento');
const formaAtiva = c => DB.valor('SELECT COALESCE(ativo,1) FROM formas_pagamento WHERE codigo=?', [c]) !== 0;
const catId = nome => DB.valor('SELECT id FROM categorias WHERE nome=?', [nome]);

// saldo real: só o que já foi confirmado (comPendentes = previsão, contando o que ainda falta confirmar)
function saldoConta(id, ate = HOJE, comPendentes = false) {
  const c = conta(id); if (!c) return 0;
  const mov = DB.valor(`SELECT COALESCE(SUM(CASE tipo WHEN 'R' THEN valor ELSE -valor END),0) FROM parcelas WHERE origem='conta' AND conta_id=? AND data<=? AND (pendente=0 OR ?)`, [id, ate, comPendentes ? 1 : 0]);
  const pag = DB.valor(`SELECT COALESCE(SUM(valor),0) FROM pagamentos_fatura WHERE tipo='pagamento' AND conta_id=? AND data<=?`, [id, ate]);
  const aj = DB.valor('SELECT COALESCE(SUM(valor),0) FROM ajustes_saldo WHERE conta_id=? AND data<=?', [id, ate]);
  return r2(c.saldo_inicial + mov - pag + aj);
}

function infoFatura(c, k) {
  const total = r2(DB.valor(`SELECT COALESCE(SUM(CASE tipo WHEN 'D' THEN valor ELSE -valor END),0) FROM parcelas WHERE origem='cartao' AND cartao_id=? AND fatura=?`, [c.id, k]));
  const pags = DB.todos('SELECT * FROM pagamentos_fatura WHERE cartao_id=? AND fatura=? ORDER BY data, id', [c.id, k]);
  const pago = r2(pags.reduce((a, p) => a + p.valor, 0));
  const naoCaixa = r2(pags.filter(p => p.tipo !== 'pagamento').reduce((a, p) => a + p.valor, 0));
  const resta = r2(total - pago);
  const fecha = fechamento(c, k), vence = vencimento(c, k);
  let status;
  if (total <= 0 && !pags.length) status = 'vazia';
  else if (pags.some(p => p.tipo === 'renegociacao')) status = 'renegociada';
  else if (pags.some(p => p.tipo === 'rotativo')) status = 'rotativo';
  else if (resta <= 0.004) status = 'paga';
  else if (HOJE > vence) status = 'vencida';
  else if (pago > 0) status = 'parcial';
  else if (HOJE >= fecha) status = 'fechada';
  else status = 'aberta';
  return { k, total, pago, resta, pags, fecha, vence, status, caixa: r2(total - naoCaixa) };
}
const ROT_STATUS = { aberta: 'Aberta', fechada: 'Fechada', paga: 'Paga', parcial: 'Paga em parte', vencida: 'Vencida', renegociada: 'Renegociada', rotativo: 'No rotativo', vazia: 'Sem lançamentos' };
const selo = st => `<span class="status st-${st}">${ROT_STATUS[st]}</span>`;

function usadoCartao(c) {
  const comp = DB.valor(`SELECT COALESCE(SUM(CASE tipo WHEN 'D' THEN valor ELSE -valor END),0) FROM parcelas WHERE origem='cartao' AND cartao_id=?`, [c.id]);
  const pag = DB.valor('SELECT COALESCE(SUM(valor),0) FROM pagamentos_fatura WHERE cartao_id=?', [c.id]);
  return Math.max(0, r2(comp - pag));
}

/* situação de cada cartão: fatura atual, em aberto até agora, parcelas futuras, disponível */
function situacaoCartao(c) {
  const kAtual = faturaDaCompra(c, HOJE), atual = infoFatura(c, kAtual);
  let emAberto = 0;
  const ks = DB.todos("SELECT DISTINCT fatura FROM parcelas WHERE origem='cartao' AND cartao_id=? AND fatura<=?", [c.id, kAtual]).map(r => r.fatura);
  for (const k of ks) { const f = infoFatura(c, k); if (f.resta > 0.004) emAberto += f.resta; }
  emAberto = r2(emAberto);
  const usado = usadoCartao(c);
  return { atual, emAberto, futuro: Math.max(0, r2(usado - emAberto)), usado, disponivel: r2(c.limite - usado) };
}
function resumoSaldos() {
  const ac = contasNosTotais().map(a => ({ ...a, saldo: saldoConta(a.id) }));
  const dinheiroVivo = r2(ac.filter(a => a.tipo === 'Carteira').reduce((s, a) => s + a.saldo, 0));
  const bancos = r2(ac.filter(a => a.tipo !== 'Carteira' && a.tipo !== 'Benefício').reduce((s, a) => s + a.saldo, 0));
  const beneficios = r2(ac.filter(a => a.tipo === 'Benefício').reduce((s, a) => s + a.saldo, 0));
  const temBenef = ac.some(a => a.tipo === 'Benefício');
  const vales = {}; ac.filter(a => a.tipo === 'Benefício').forEach(a => { const k = valeDe(a); vales[k] = r2((vales[k] || 0) + a.saldo); });
  const cs = cartoesVivos().map(c => ({ ...c, sit: situacaoCartao(c) }));
  const devendo = r2(cs.reduce((s, c) => s + c.sit.emAberto, 0));
  const futuro = r2(cs.reduce((s, c) => s + c.sit.futuro, 0));
  const disponivel = r2(cs.reduce((s, c) => s + c.sit.disponivel, 0));
  return { ac, cs, dinheiroVivo, bancos, beneficios, temBenef, vales, devendo, futuro, disponivel, liquido: r2(dinheiroVivo + bancos - devendo) }; // VR/VA não entra: só serve para alimentação/mercado
}

/* ---------- estado da tela ---------- */
const V = { tela: 'painel', mes: ym(HOJE), cartao: null, fatura: null, busca: '' };
try { const t = localStorage.getItem('mf.tela'); if (t) V.tela = t; } catch (e) { /* sem armazenamento */ }

const MENU = [
  // id, nome, nome curto (celular), ícone, fica no menu de baixo do celular, grupo do menu lateral
  ['painel', 'Painel', 'Início', 'bi-speedometer2', 1, 'Dia a dia'],
  ['lancamentos', 'Lançamentos', 'Lançam.', 'bi-list-ul', 1, 'Dia a dia'],
  ['cartoes', 'Cartões', 'Cartões', 'bi-credit-card-2-front', 1, 'Dia a dia'],
  ['gastos', 'Gastos por categoria', 'Gastos', 'bi-pie-chart', 1, 'Dia a dia'],
  ['contas', 'Contas e benefícios', 'Contas', 'bi-bank', 0, 'Dinheiro'],
  ['assinaturas', 'Salário e fixos', 'Salário e fixos', 'bi-calendar2-check', 0, 'Dinheiro'],
  ['receber', 'A receber', 'A receber', 'bi-arrow-return-left', 0, 'Dinheiro'],
  ['saude', 'Saúde', 'Saúde', 'bi-heart-pulse', 0, 'Dinheiro'],
  ['veiculos', 'Veículos', 'Veículos', 'bi-car-front', 0, 'Patrimônio'],
  ['imoveis', 'Imóveis e outros bens', 'Imóveis e bens', 'bi-house-door', 0, 'Patrimônio'],
  ['importar', 'Importar', 'Importar', 'bi-file-earmark-arrow-up', 0, 'Ferramentas'],
  ['arquivados', 'Arquivados', 'Arquivados', 'bi-archive', 0, 'Ferramentas'],
  ['ajustes', 'Ajustes', 'Ajustes', 'bi-gear', 0, 'Ferramentas']
];
const TELAS_VALIDAS = MENU.map(m => m[0]);
const COR_MENU = { painel: '#4dabf7', lancamentos: '#748ffc', cartoes: '#b197fc', gasto: '#f783ac', gastos: '#f783ac', contas: '#38d9a9', assinaturas: '#69db7c', receber: '#3bc9db', saude: '#ff8787', veiculos: '#ffa94d', imoveis: '#e8b07a', importar: '#66d9e8', arquivados: '#ced4da', ajustes: '#adb5bd' };
/* ícone do menu; "a+b" desenha dois ícones juntos (ex.: carro + casa) */
const iconeMenu = ic => ic.includes('+') ? `<span class="ic-duplo">${ic.split('+').map(x => `<i class="bi ${x}"></i>`).join('')}</span>` : `<i class="bi ${ic}"></i>`;
// nome curto mostrado no botão “Mais” quando a tela atual está dentro dele
const ROTULO_MAIS = { contas: 'Contas', assinaturas: 'Fixos', receber: 'Receber', saude: 'Saúde', veiculos: 'Veículos', imoveis: 'Imóveis', importar: 'Importar', arquivados: 'Arquivados', ajustes: 'Ajustes' };
const APP_VERSAO = '3.2.1 · 09/12/2026';

// todo indicador ganha um símbolo e uma cor conforme o que mostra
const KPI_ICONES = [[/receit|recebid|renda|líquido|entrada|bruto/i, 'bi-arrow-down-circle-fill', '#2f9e44'], [/despes|gast|custo|a pagar|desconto|fixos/i, 'bi-arrow-up-circle-fill', '#e03131'],
  [/limite|cartão|fatura/i, 'bi-credit-card', '#7048e8'], [/nas contas|saldo nas contas/i, 'bi-bank', '#3d9bd6'],
  [/saldo|disponível|sobra|resultado|líquido/i, 'bi-wallet2', '#2366c4'], [/média/i, 'bi-bar-chart-line', '#7048e8'], [/km|consumo/i, 'bi-speedometer2', '#0ca678'],
  [/valor|patrimônio/i, 'bi-gem', '#ae3ec9'], [/reembols|deve/i, 'bi-arrow-return-left', '#0c8599'], [/atendiment|plano|saúde/i, 'bi-heart-pulse', '#e64980'],
  [/parcela|futur/i, 'bi-calendar3', '#f08c00'], [/limite|cartão|fatura/i, 'bi-credit-card', '#7048e8'], [/dinheiro|espécie/i, 'bi-cash-coin', '#2f9e44'], [/conta/i, 'bi-bank', '#3d9bd6']];
function decorarKpis() {
  document.querySelectorAll('#conteudo .kpi:not(.kpi-ic):not(.kpi-benef)').forEach(k => {
    const rot = k.querySelector('span')?.textContent || '', m = KPI_ICONES.find(([re]) => re.test(rot)); if (!m) return;
    k.classList.add('kpi-ic'); k.style.setProperty('--kc', m[2]); k.insertAdjacentHTML('afterbegin', `<i class="bi ${m[1]} kpi-i"></i>`);
  });
}
function render() {
  LOGOS = null; ICONES_USER = null; // relê os logos (backup restaurado, dados apagados...)
  // 'patrimonio' (avisos e versões antigas) abre a tela certa conforme o bem
  if (V.tela === 'ipva') V.tela = 'veiculos';
  if (V.tela === 'patrimonio') V.tela = V.bem && bem(V.bem) && bem(V.bem).tipo !== 'veiculo' ? 'imoveis' : 'veiculos';
  if (!TELAS_VALIDAS.includes(V.tela)) V.tela = 'painel';
  let grupo = '';
  $('#menuLateral').innerHTML = '<nav class="nav flex-column">' + MENU.map(([id, n, , ic, , g]) => { const sep = g !== grupo ? `<div class="sep">${g}</div>` : ''; grupo = g; return sep + `<a href="#" class="nav-link ${V.tela === id ? 'active' : ''}" style="--mc:${COR_MENU[id] || '#8ecdf2'}" data-acao="ir" data-id="${id}"><span class="mi">${iconeMenu(ic)}</span><span class="mt">${n}</span>${id === 'receber' && DB.valor("SELECT COUNT(*) FROM reembolsos WHERE status='pendente'") ? ' <span class="badge rounded-pill text-bg-destaque ms-auto">' + DB.valor("SELECT COUNT(*) FROM reembolsos WHERE status='pendente'") + '</span>' : ''}</a>`; }).join('') + '</nav><div class="lat-rodape">' + (() => { let d = {}; try { d = JSON.parse(cfg('drive', '{}')) || {}; } catch (e) { /* sem config */ } return d.sync && d.email ? '<span><i class="bi bi-cloud-check"></i> sincronizado no Google Drive</span>' : d.email ? '<span><i class="bi bi-cloud-arrow-up"></i> cópias no Google Drive</span>' : '<span><i class="bi bi-shield-lock"></i> dados neste aparelho</span>'; })() + '</div>';
  const emMais = !MENU.some(m => m[0] === V.tela && m[4]);
  $('#menuInferior').innerHTML = MENU.filter(m => m[4]).map(([id, , c, ic]) => `<button type="button" class="${V.tela === id ? 'active' : ''}" data-acao="ir" data-id="${id}">${iconeMenu(ic)}${c}</button>`).join('')
    + `<button type="button" class="${emMais ? 'active' : ''}" data-acao="mais"><i class="bi bi-grid-3x3-gap"></i>${emMais ? ROTULO_MAIS[V.tela] || 'Mais' : 'Mais'}</button>`;
  { const rm = $('#rotuloMes'), fora = V.mes !== ym(HOJE); rm.innerHTML = esc(rotMes(V.mes)) + (fora ? ' <span class="mes-hoje"><i class="bi bi-arrow-counterclockwise"></i> hoje</span>' : ''); rm.classList.toggle('fora-hoje', fora); rm.title = fora ? 'Você está vendo outro mês. Toque para voltar a ' + rotMes(ym(HOJE)) : 'Mês atual'; }
  $('#seletorMes').classList.toggle('d-none', !['painel', 'lancamentos', 'gastos', 'assinaturas', 'receber'].includes(V.tela));
  $('#btnPrivacidade').innerHTML = `<i class="bi ${PRIVADO ? 'bi-eye-slash' : 'bi-eye'}"></i>`;
  $('#btnPrivacidade').title = PRIVADO ? 'Mostrar valores' : 'Esconder valores';
  atualizarSino();
  const telas = { painel: telaPainel, lancamentos: telaLancamentos, cartoes: telaCartoes, gastos: telaGastos, contas: telaContas, assinaturas: telaAssinaturas, receber: telaReceber, veiculos: () => telaPatrimonio('veiculos'), imoveis: () => telaPatrimonio('imoveis'), importar: telaImportar, arquivados: telaArquivados, saude: telaSaude, ajustes: telaAjustes };
  $('#conteudo').innerHTML = telas[V.tela]();
  if (V.tela === 'ajustes') carregarBackups();
  decorarKpis();
  if (typeof pintarUsuario === 'function') pintarUsuario();
  rotularTabelas($('#conteudo'));
}
/* no celular, cada célula de tabela .stack mostra o nome da coluna */
function rotularTabelas(raiz) {
  raiz.querySelectorAll('table.stack').forEach(t => {
    const cab = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim());
    t.querySelectorAll('tbody tr, tfoot tr').forEach(tr => { let i = 0; [...tr.children].forEach(td => { td.setAttribute('data-l', cab[i] || ''); i += td.colSpan || 1; }); });
  });
}

/* ============================================================
   PAINEL
   ============================================================ */
function despesasContaNoMes(M) {
  return r2(DB.valor(`SELECT COALESCE(SUM(valor),0) FROM parcelas WHERE origem='conta' AND tipo='D' AND substr(data,1,7)=?`, [M]));
}
function telaPainel() {
  const M = V.mes, cs = cartoesVivos(), ac = contasNosTotais();
  if (!cs.length && !ac.length && !DB.valor('SELECT (SELECT COUNT(*) FROM contas)+(SELECT COUNT(*) FROM cartoes)')) {
    return `<div class="painel boas-vindas">
      <div class="bv-topo">${typeof avatarUsuario === 'function' ? avatarUsuario() : ''}<div><div class="bv-ola">Olá${typeof nomeUsuario === 'function' ? ', ' + esc(nomeUsuario()) : ''}! 👋</div>
        <h2 class="bv-tit">Vamos começar suas finanças</h2><p class="bv-sub">Cadastre onde está o seu dinheiro. Depois é só lançar compras no débito, Pix, crédito à vista ou parcelado e acompanhar as faturas.</p></div></div>
      <div class="grade-escolha bv-grade">
        <button type="button" class="escolha" style="--ac:#2366c4" data-acao="novaConta"><span class="ab-ic"><i class="bi bi-bank"></i></span><b>Cadastrar conta</b><small class="mini">corrente, salário, digital ou carteira</small></button>
        <button type="button" class="escolha" style="--ac:#7048e8" data-acao="novoCartao"><span class="ab-ic"><i class="bi bi-credit-card"></i></span><b>Cadastrar cartão</b><small class="mini">limite, fechamento e vencimento</small></button>
        <button type="button" class="escolha" style="--ac:#0ca678" data-acao="novaEmpresa"><span class="ab-ic"><i class="bi bi-briefcase"></i></span><b>Cadastrar empresa</b><small class="mini">salário e benefícios automáticos</small></button>
        <button type="button" class="escolha" style="--ac:#f08c00" data-acao="exemplo"><span class="ab-ic"><i class="bi bi-magic"></i></span><b>Ver com dados de exemplo</b><small class="mini">explore o aplicativo antes de cadastrar</small></button>
      </div></div>`;
  }
  // dinheiro de verdade (VR/VA fica à parte) · separa o que já foi confirmado do que ainda falta
  const somaConta = (tipo, pend) => r2(DB.valor(`SELECT COALESCE(SUM(p.valor),0) FROM parcelas p JOIN contas c ON c.id=p.conta_id WHERE p.origem='conta' AND p.tipo=? AND c.tipo<>'Benefício' AND p.pendente=? AND substr(p.data,1,7)=?`, [tipo, pend, M]));
  const recOk = somaConta('R', 0), recPend = somaConta('R', 1), despOk = somaConta('D', 0), despPend = somaConta('D', 1);
  const receitas = r2(recOk + recPend);
  const despConta = r2(despOk + despPend);
  const fats = cs.map(c => ({ c, ...infoFatura(c, faturaQueVenceEm(c, M)) }));
  const totFat = r2(fats.reduce((a, f) => a + f.caixa, 0)), fatPaga = r2(fats.reduce((a, f) => a + Math.min(f.caixa, Math.max(0, f.pago || 0)), 0));
  const despesas = r2(despConta + totFat), pagoMes = r2(despOk + fatPaga), aPagar = r2(despesas - pagoMes);
  const ajMes = r2(DB.valor("SELECT COALESCE(SUM(a.valor),0) FROM ajustes_saldo a JOIN contas c ON c.id=a.conta_id WHERE c.tipo<>'Benefício' AND substr(a.data,1,7)=?", [M]));
  const resultado = r2(receitas - despesas + ajMes), emCaixa = r2(recOk - pagoMes + ajMes);
  const movVale = {}; DB.todos(`SELECT c.id, c.nome, c.banco, p.tipo, p.pendente, p.valor FROM parcelas p JOIN contas c ON c.id=p.conta_id WHERE p.origem='conta' AND c.tipo='Benefício' AND substr(p.data,1,7)=?`, [M]).forEach(x => {
    const k = valeDe(x), o = movVale[k] = movVale[k] || { rec: 0, uso: 0 };
    if (x.tipo === 'R') o.rec = r2(o.rec + x.valor); else if (!x.pendente) o.uso = r2(o.uso + x.valor);
  });
  const barra = (ok, tot, cor = '#2f9e44') => `<div class="barra-dest"><span style="--bc:${cor};width:${tot > 0 ? Math.min(100, ok / tot * 100).toFixed(1) : 0}%"></span></div>`;
  const R = resumoSaldos();

  // próximos 12 meses
  const meses = [];
  for (let i = 0; i < 12; i++) {
    const Mi = addM(M, i);
    const v = r2(despesasContaNoMes(Mi) + cs.reduce((a, c) => a + infoFatura(c, faturaQueVenceEm(c, Mi)).caixa, 0) + assinaturasPrevistas(Mi));
    meses.push([Mi, v]);
  }
  const maxM = Math.max(1, ...meses.map(m => m[1]));

  // categorias do mês
  const cat = {};
  DB.todos(`SELECT c.nome, SUM(p.valor) v FROM parcelas p LEFT JOIN categorias c ON c.id=p.categoria_id WHERE p.origem='conta' AND p.tipo='D' AND p.pendente=0 AND substr(p.data,1,7)=? GROUP BY c.nome`, [M]).forEach(r => cat[r.nome || 'Sem categoria'] = (cat[r.nome || 'Sem categoria'] || 0) + r.v);
  cs.forEach(c => DB.todos(`SELECT c.nome, SUM(CASE p.tipo WHEN 'D' THEN p.valor ELSE -p.valor END) v FROM parcelas p LEFT JOIN categorias c ON c.id=p.categoria_id WHERE p.origem='cartao' AND p.cartao_id=? AND p.fatura=? GROUP BY c.nome`, [c.id, faturaQueVenceEm(c, M)]).forEach(r => cat[r.nome || 'Sem categoria'] = (cat[r.nome || 'Sem categoria'] || 0) + r.v));
  const cats = Object.entries(cat).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const maxC = Math.max(1, ...cats.map(x => x[1]));

  // próximos vencimentos (30 dias)
  const ate = addDias(HOJE, 30);
  const venc = DB.todos(`SELECT p.*, ct.nome conta_nome FROM parcelas p LEFT JOIN contas ct ON ct.id=p.conta_id WHERE p.origem='conta' AND p.tipo='D' AND p.data>? AND p.data<=? ORDER BY p.data`, [HOJE, ate])
    .map(p => ({ data: p.data, t: p.descricao, s: p.conta_nome || 'Conta', v: p.valor, ic: 'bi-bank' }));
  cs.forEach(c => { const k0 = faturaDaCompra(c, HOJE); [-1, 0, 1].forEach(d => { const f = infoFatura(c, addM(k0, d)); if (f.resta > 0.004 && !['renegociada', 'rotativo'].includes(f.status) && f.vence <= ate) venc.push({ data: f.vence, t: 'Fatura ' + c.nome, s: rotMes(f.k) + ' · ' + ROT_STATUS[f.status], v: f.resta, ic: 'bi-credit-card', atraso: f.vence < HOJE }); }); });
  venc.sort((a, b) => a.data.localeCompare(b.data));

  return `
  <div class="row g-3 mb-3">
    <div class="col-lg-5"><div class="destaque destaque-fig h-100"><i class="bi ${resultado < 0 ? 'bi-graph-down-arrow' : 'bi-graph-up-arrow'} fig-marca"></i>
      <div class="fw-semibold"><i class="bi bi-calendar2-check me-1"></i>Resultado previsto em ${rotMesLongo(M)}</div>
      <div class="grande my-1 ${resultado < 0 ? 'neg' : ''}">${dinheiro(resultado)}</div>
      <div class="dest-linhas">
        <div><div class="d-flex justify-content-between"><span><i class="bi bi-arrow-down-circle"></i> Recebido</span><b>${dinheiro(recOk)} <small>de ${dinheiro(receitas)}</small></b></div>${barra(recOk, receitas)}
          ${recPend > 0 ? `<div class="dest-falta">falta confirmar ${dinheiro(recPend)}</div>` : ''}</div>
        <div><div class="d-flex justify-content-between"><span><i class="bi bi-arrow-up-circle"></i> Pago</span><b>${dinheiro(pagoMes)} <small>de ${dinheiro(despesas)}</small></b></div>${barra(pagoMes, despesas, '#e8590c')}
          ${aPagar > 0 ? `<div class="dest-falta">falta pagar ${dinheiro(aPagar)}</div>` : ''}</div>
        ${ajMes ? `<div class="d-flex justify-content-between"><span><i class="bi bi-sliders"></i> Ajuste de saldo</span><b>${ajMes > 0 ? '+' : '−'} ${dinheiro(Math.abs(ajMes))}</b></div>` : ''}
        <div class="d-flex justify-content-between dest-caixa"><span>Até agora no mês</span><b class="${emCaixa < 0 ? 'neg' : ''}">${emCaixa >= 0 ? '+' : '−'} ${dinheiro(Math.abs(emCaixa))}</b></div>
        ${Object.keys(VALES).filter(k => movVale[k]).map(k => `<div class="dest-vr"><i class="bi ${VALES[k].ic}"></i> <b>${VALES[k].curto}</b> (à parte): recarga ${dinheiro(movVale[k].rec)} · usado ${dinheiro(movVale[k].uso)}</div>`).join('')}
      </div>
    </div></div>
    <div class="col-lg-7"><div class="row g-3 h-100">
      <div class="col-6"><div class="kpi"><span><i class="bi bi-cash-coin"></i> Dinheiro em espécie</span><b class="${R.dinheiroVivo < 0 ? 'neg' : ''}">${dinheiro(R.dinheiroVivo)}</b>${R.temBenef ? Object.keys(VALES).filter(k => k in R.vales).map(k => `<span class="mt-1 benef-sep"><i class="bi ${VALES[k].ic}"></i> ${VALES[k].curto} (à parte): <b class="text-body">${dinheiro(R.vales[k])}</b></span>`).join('') : ''}</div></div>
      <div class="col-6"><div class="kpi"><span><i class="bi bi-bank"></i> Saldo nas contas</span><b class="${R.bancos < 0 ? 'neg' : ''}">${dinheiro(R.bancos)}</b></div></div>
      <div class="col-6"><div class="kpi"><span><i class="bi bi-credit-card"></i> A pagar nos cartões (faturas)</span><b class="${R.devendo > 0 ? 'neg' : ''}">${dinheiro(R.devendo)}</b></div></div>
      <div class="col-6"><div class="kpi"><span><i class="bi bi-credit-card-2-front"></i> Limite disponível</span><b class="${R.disponivel < 0 ? 'neg' : ''}">${dinheiro(R.disponivel)}</b></div></div>
    </div></div>
  </div>
  <div class="d-grid d-sm-flex gap-2 mb-3">
    <button class="btn btn-dark btn-lg fs-6" data-acao="importar"><i class="bi bi-file-earmark-arrow-up me-1"></i>Importar fatura / extrato do banco</button>
  </div>
  ${typeof lembreteDrive === 'function' ? lembreteDrive() : ''}
  ${blocoConfirmar()}
  ${blocoProximasFaturas(3, true)}
  ${resumoNotifPainel()}
  <section class="painel mb-3"><div class="d-flex justify-content-between flex-wrap gap-2 align-items-baseline mb-2"><h2 class="mb-0">Seus saldos hoje</h2>
    <div class="mini">Dinheiro + contas − faturas em aberto${R.temBenef ? ' (sem VR e VA)' : ''} = <b class="${R.liquido < 0 ? 'neg' : ''}">${dinheiro(R.liquido)}</b>${R.futuro > 0 ? ` · parcelas futuras nos cartões: ${dinheiro(R.futuro)}` : ''}${(() => { const v = DB.valor("SELECT COALESCE(SUM(valor),0) FROM reembolsos WHERE status='pendente'"); return v > 0 ? ` · <a href="#" data-acao="ir" data-id="receber">a receber de reembolsos: ${dinheiro(v)}</a>` : ''; })()}</div></div>
    <div class="row g-3">
      <div class="col-lg-6">${R.ac.length ? R.ac.map(a => `<div class="linha clicavel" data-acao="editarConta" data-id="${a.id}">
        ${a.banco && a.tipo !== 'Carteira' ? seloBanco(a.banco) : `<div class="ic"><i class="bi ${iconeConta(a.tipo)}"></i></div>`}
        <div class="meio"><div class="t">${esc(a.nome)}${a.ativo ? '' : ' <span class="status st-vazia">Arquivada</span>'}</div><div class="mini">${a.tipo === 'Carteira' ? 'Dinheiro em espécie' : a.tipo === 'Benefício' ? 'Cartão benefício' + (a.banco ? ' · ' + esc(a.banco) : '') : esc([a.banco, a.tipo].filter(Boolean).join(' · '))}</div></div>
        <div class="valor fw-semibold ${a.saldo < 0 ? 'neg' : ''}">${dinheiro(a.saldo)}</div></div>`).join('') : '<p class="mini vazio-p">Nenhuma conta cadastrada.</p>'}</div>
      <div class="col-lg-6">${R.cs.length ? R.cs.map(c => `<div class="linha clicavel" data-acao="abrirFatura" data-id="${c.id}" data-k="${c.sit.atual.k}">
        <div class="ic" style="background:${esc(c.cor)};color:#fff"><i class="bi bi-credit-card"></i></div>
        <div class="meio"><div class="t">${esc(c.nome)}${c.ativo ? '' : ' <span class="status st-vazia">Arquivado</span>'}</div><div class="mini">Fatura atual ${dinheiro(c.sit.atual.total)} · vence ${rotData(c.sit.atual.vence)} · disponível ${dinheiro(c.sit.disponivel)}</div></div>
        <div class="valor fw-semibold ${c.sit.emAberto > 0 ? 'neg' : ''}">${dinheiro(c.sit.emAberto)}<div class="mini">a pagar</div></div></div>`).join('') : '<p class="mini vazio-p">Nenhum cartão cadastrado.</p>'}</div>
    </div></section>
  <div class="row g-3">
    <div class="col-lg-6"><section class="painel h-100"><h2>Faturas com vencimento em ${rotMes(M)}</h2>
      ${fats.length ? fats.map(f => `<div class="linha clicavel" data-acao="abrirFatura" data-id="${f.c.id}" data-k="${f.k}">
        <div class="ic" style="background:${esc(f.c.cor)};color:#fff"><i class="bi bi-credit-card"></i></div>
        <div class="meio"><div class="t">${esc(f.c.nome)}</div><div class="mini">Vence ${rotData(f.vence)} · ${selo(f.status)}</div></div>
        <div class="valor fw-semibold">${dinheiro(f.total)}${f.pago > 0 ? `<div class="mini">resta ${dinheiro(Math.max(0, f.resta))}</div>` : ''}</div></div>`).join('') : '<p class="mini mb-0 vazio-p">Nenhum cartão cadastrado.</p>'}
    </section></div>
    <div class="col-lg-6"><section class="painel h-100"><h2>Próximos vencimentos (30 dias)</h2>
      ${venc.length ? venc.slice(0, 8).map(x => `<div class="linha"><div class="ic"><i class="bi ${x.ic}"></i></div>
        <div class="meio"><div class="t">${esc(x.t)}</div><div class="mini ${x.atraso ? 'neg' : ''}">${rotData(x.data)} · ${esc(x.s)}</div></div>
        <div class="valor">${dinheiro(x.v)}</div></div>`).join('') : '<p class="mini mb-0">Nada a vencer nos próximos 30 dias.</p>'}
    </section></div>
    <div class="col-lg-6"><section class="painel h-100"><h2>Compromissos dos próximos 12 meses</h2>
      <p class="mini">Faturas + débitos e parcelas em conta já lançados + assinaturas previstas.</p>
      ${meses.map(([k, v]) => `<div class="barra"><span>${rotMes(k)}</span><div class="trilho"><div class="enche" style="--bc:${corEscala(v / maxM)};width:${(v / maxM * 100).toFixed(1)}%"></div></div><span class="valor">${dinheiro(v)}</span></div>`).join('')}
    </section></div>
    <div class="col-lg-6"><section class="painel h-100"><h2>Despesas por categoria em ${rotMes(M)}</h2>
      ${cats.length ? cats.map(([n, v]) => `<div class="barra cat"><span class="text-truncate d-flex align-items-center gap-2">${icCat(n, 24)}<span class="text-truncate">${esc(n)}</span></span><div class="trilho"><div class="enche" style="--bc:${corCategoria(n)};width:${(v / maxC * 100).toFixed(1)}%"></div></div><span class="valor">${dinheiro(v)}</span></div>`).join('') : '<p class="mini mb-0 vazio-p">Sem despesas neste mês.</p>'}
    </section></div>
  </div>`;
}

/* ============================================================
   LANÇAMENTOS
   ============================================================ */
function movimentosDoMes(M) {
  const rows = DB.todos(`SELECT p.*, l.forma, l.para_quem, l.grupo_id, (SELECT pessoa FROM reembolsos x WHERE x.lancamento_id=l.id LIMIT 1) reemb_pessoa, f.nome forma_nome, c.nome cat_nome, ct.nome conta_nome, r.tipo reneg_tipo
    FROM parcelas p LEFT JOIN lancamentos l ON l.id=p.lancamento_id LEFT JOIN formas_pagamento f ON f.codigo=l.forma
    LEFT JOIN categorias c ON c.id=p.categoria_id LEFT JOIN contas ct ON ct.id=p.conta_id LEFT JOIN renegociacoes r ON r.id=p.renegociacao_id
    WHERE p.origem='conta' AND substr(p.data,1,7)=?`, [M]);
  todosCartoes().forEach(c => {
    DB.todos(`SELECT p.*, l.forma, l.para_quem, l.grupo_id, (SELECT pessoa FROM reembolsos x WHERE x.lancamento_id=l.id LIMIT 1) reemb_pessoa, f.nome forma_nome, cg.nome cat_nome, r.tipo reneg_tipo FROM parcelas p
      LEFT JOIN lancamentos l ON l.id=p.lancamento_id LEFT JOIN formas_pagamento f ON f.codigo=l.forma
      LEFT JOIN categorias cg ON cg.id=p.categoria_id LEFT JOIN renegociacoes r ON r.id=p.renegociacao_id
      WHERE p.origem='cartao' AND p.cartao_id=? AND p.fatura=?`, [c.id, faturaQueVenceEm(c, M)])
      .forEach(p => rows.push({ ...p, conta_nome: c.nome }));
  });
  DB.todos("SELECT a.id, a.conta_id, a.data, a.valor, a.observacao, c.nome conta_nome FROM ajustes_saldo a JOIN contas c ON c.id=a.conta_id WHERE substr(a.data,1,7)=?", [M])
    .forEach(a => rows.push({ id: -a.id, ajuste: true, ajuste_conta: a.conta_id, tipo: a.valor >= 0 ? 'R' : 'D', valor: Math.abs(a.valor), data: a.data, descricao: 'Ajuste de saldo' + (a.observacao ? ' – ' + a.observacao : ''), cat_nome: 'Ajuste de saldo', forma_nome: 'fora de receitas e despesas', conta_nome: a.conta_nome, pendente: 0 }));
  return rows.sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
}
function iconeForma(p) {
  if (p.ajuste) return 'bi-sliders';
  if (p.renegociacao_id) return 'bi-arrow-repeat';
  return { debito: 'bi-bank', pix: 'bi-qr-code', pix_parcelado: 'bi-qr-code', dinheiro: 'bi-cash-coin', transferencia: 'bi-arrow-left-right', beneficio: 'bi-basket2', credito: 'bi-credit-card', credito_parcelado: 'bi-credit-card-2-back', pix_credito: 'bi-qr-code-scan' }[p.forma] || 'bi-dot';
}
function telaLancamentos() {
  const M = V.mes;
  let rows = movimentosDoMes(M);
  const q = V.busca.trim().toLowerCase();
  if (q) rows = rows.filter(p => (p.descricao + ' ' + (p.cat_nome || '') + ' ' + (p.conta_nome || '') + ' ' + (p.forma_nome || '')).toLowerCase().includes(q));
  const conf = rows.filter(p => !p.pendente), pend = rows.filter(p => p.pendente);
  const fl = V.fLanc || 'todos', FILTROS = [['todos', 'Todos', 'bi-list-ul', '#3d9bd6', () => true], ['D', 'Despesas', 'bi-arrow-up-circle', '#e03131', p => p.tipo === 'D' && !p.ajuste], ['R', 'Receitas', 'bi-arrow-down-circle', '#2f9e44', p => p.tipo === 'R' && !p.ajuste], ['pend', 'A confirmar', 'bi-hourglass-split', '#f08c00', p => p.pendente], ['cartao', 'Cartão', 'bi-credit-card', '#7048e8', p => !!p.fatura]];
  const filtroF = (FILTROS.find(x => x[0] === fl) || FILTROS[0])[4], visiveis = rows.filter(filtroF);
  const DIAS_SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  let diaAnt = '';
  const linhaL = p => { const d = p.data, sep = d !== diaAnt ? (() => { diaAnt = d; const dt = pd(d), tot = r2(visiveis.filter(x => x.data === d && !x.pendente).reduce((a, x) => a + (x.tipo === 'R' ? x.valor : -x.valor), 0)); return `<div class="dia-sep"><span><b>${d.slice(8, 10)}</b> ${DIAS_SEM[dt.getDay()]}${d === HOJE ? ' · hoje' : ''}</span><span class="${tot < 0 ? '' : 'pos'}">${tot ? (tot > 0 ? '+ ' : '− ') + dinheiro(Math.abs(tot)) : ''}</span></div>`; })() : '';
    const cat = p.cat_nome || 'Sem categoria';
    return sep + `<div class="lanc clicavel ${p.pendente ? 'pendente' : ''}" style="--cc:${corCategoria(cat)}" data-acao="${p.ajuste ? 'ajustarSaldo' : p.lancamento_id ? 'editarLancamento' : 'abrirFatura'}" data-id="${p.ajuste ? p.ajuste_conta : p.lancamento_id || p.cartao_id || ''}" data-k="${p.fatura || ''}">
      <span class="lanc-ic"><i class="bi ${iconeCategoria(cat)}"></i><span class="lanc-forma"><i class="bi ${iconeForma(p)}"></i></span></span>
      <div class="meio"><div class="t${p.pendente ? ' t-pend' : ''}"><span class="t-txt">${esc(p.descricao)}</span>${p.pendente ? '<span class="status st-pend"><i class="bi bi-hourglass-split"></i><span class="st-rot"> A confirmar</span></span>' : ''}</div>
        <div class="mini text-truncate"><span class="lanc-cat">${esc(cat)}</span> · ${esc(p.renegociacao_id ? (p.reneg_tipo === 'rotativo' ? 'Rotativo' : 'Renegociação') : (p.forma_nome || ''))}${p.conta_nome ? ' · ' + esc(p.conta_nome) : ''}${p.fatura ? ' · fatura ' + rotMes(p.fatura) : ''}</div></div>
      <div class="valor ${p.tipo === 'R' ? 'pos' : ''}">${p.tipo === 'R' ? '+' : '−'} ${dinheiro(p.valor)}</div></div>`; };
  const rec = r2(conf.filter(p => p.tipo === 'R' && !p.ajuste).reduce((a, p) => a + p.valor, 0));
  const des = r2(conf.filter(p => p.tipo === 'D' && !p.ajuste).reduce((a, p) => a + p.valor, 0));
  const aj = r2(conf.filter(p => p.ajuste).reduce((a, p) => a + (p.tipo === 'R' ? p.valor : -p.valor), 0)), sal = r2(rec - des + aj);
  return `
  <div class="mb-3">
    <h1 class="h4 fw-bold mb-0">Lançamentos de ${rotMesLongo(M)}</h1>
    <div class="mini">Compras no cartão aparecem no mês em que a fatura vence.</div>
  </div>
  <div class="barra-acoes mb-3">
    <div class="busca"><i class="bi bi-search"></i><input type="search" class="form-control" placeholder="Buscar descrição, categoria, conta…" value="${esc(V.busca)}" id="busca" aria-label="Buscar lançamentos"></div>
    <button class="btn btn-dark text-nowrap" data-acao="importar"><i class="bi bi-file-earmark-arrow-up me-1"></i>Importar fatura / extrato</button>
  </div>
  <div class="row g-3 mb-3">
    <div class="col-4"><div class="kpi kpi-ic" style="--kc:var(--mf-pos)"><i class="bi bi-arrow-down-circle-fill kpi-i"></i><span>Receitas</span><b class="pos">${dinheiro(rec)}</b></div></div>
    <div class="col-4"><div class="kpi kpi-ic" style="--kc:var(--mf-neg)"><i class="bi bi-arrow-up-circle-fill kpi-i"></i><span>Despesas</span><b class="neg">${dinheiro(des)}</b></div></div>
    <div class="col-4"><div class="kpi kpi-ic" style="--kc:${sal < 0 ? 'var(--mf-neg)' : '#3d9bd6'}"><i class="bi bi-wallet2 kpi-i"></i><span>Saldo</span><b class="${sal < 0 ? 'neg' : 'pos'}">${dinheiro(sal)}</b>${aj ? `<span class="kpi-aj"><i class="bi bi-sliders"></i> inclui ajuste ${aj > 0 ? '+' : '−'} ${dinheiro(Math.abs(aj))}</span>` : ''}</div></div>
  </div>
  ${pend.length ? `<div class="aviso-pend mb-2"><i class="bi bi-hourglass-split"></i> ${pend.length === 1 ? '1 lançamento a confirmar' : pend.length + ' lançamentos a confirmar'} — fora dos totais e do saldo até você confirmar.</div>` : ''}
  <div class="chips-saude mb-3">${FILTROS.map(([k, rot, ic, cor, fn]) => { const n = rows.filter(fn).length; return k !== 'todos' && !n ? '' : `<button type="button" class="chip-saude ${k === fl ? 'ativo' : ''}" style="--ac:${cor}" data-acao="fLanc" data-id="${k}"><i class="bi ${ic}"></i>${rot}<small>${n}</small></button>`; }).join('')}</div>
  <section class="painel lista-lanc">
  ${visiveis.length ? visiveis.map(linhaL).join('')
    : `<div class="vazio"><i class="bi bi-receipt"></i>${q ? 'Nada encontrado para essa busca.' : 'Nenhum lançamento neste mês.'}<div class="mt-3"><button class="btn btn-warning" data-acao="novoLancamento"><i class="bi bi-plus-lg me-1"></i>Novo lançamento</button></div></div>`}
  </section>`;
}

/* ---------- formulário de lançamento ---------- */
const TIPOS_GASTO = {
  veiculo: ['Combustível', 'Troca de óleo', 'Revisão', 'Manutenção preventiva', 'Manutenção corretiva', 'Pneu', 'Peças', 'Seguro', 'IPVA', 'Licenciamento', 'Multa', 'Transferência / documentação', 'Estacionamento', 'Pedágio', 'Lavagem', 'Financiamento / consórcio', 'Outros'],
  imovel: ['IPTU', 'Condomínio', 'Taxa de lixo', 'Água', 'Energia', 'Gás', 'Internet', 'Seguro', 'Financiamento', 'Aluguel pago', 'Reforma', 'Manutenção', 'Móveis e equipamentos', 'ITBI / escritura / registro', 'Corretagem / administração', 'Outros'],
  outro: ['Manutenção', 'Peças', 'Seguro', 'Acessórios', 'Impostos e taxas', 'Outros']
};
// "Serviços e peças" só faz sentido em oficina: manutenção do veículo
const TG_OFICINA = ['Troca de óleo', 'Revisão', 'Manutenção preventiva', 'Manutenção corretiva', 'Pneu', 'Peças'];
const mostraItens = (f, b) => !!b && b.tipo === 'veiculo' && (TG_OFICINA.includes(f.tipo_gasto.value) || !!f.querySelector('.item-serv'));
const IMPOSTOS_GOVERNO = ['IPVA', 'Licenciamento', 'Multa', 'Transferência / documentação', 'IPTU', 'Taxa de lixo', 'ITBI / escritura / registro', 'Imposto de Renda (IRPF)', 'INSS (carnê / GPS)', 'DAS MEI', 'ISS', 'CNH', 'RG / CPF / passaporte', 'Outras taxas do governo'];
const COMBUSTIVEIS = ['Gasolina', 'Gasolina aditivada', 'Etanol', 'Diesel', 'GNV', 'Recarga elétrica'];
const POSICOES_PNEU = ['Dianteiro', 'Traseiro', 'Dianteiro e traseiro', 'Todos (4)', 'Dianteiros (2)', 'Traseiros (2)', 'Estepe'];
const ehImposto = t => IMPOSTOS_GOVERNO.includes(t) || t === 'Impostos e taxas';
const bens = incl => DB.todos('SELECT * FROM bens WHERE ativo=1 OR id=? ORDER BY ativo DESC, nome', [idIncl(incl)]);
const bem = id => DB.um('SELECT * FROM bens WHERE id=?', [id]);
const iconeBem = b => b.tipo === 'imovel' ? 'bi-house-door' : b.tipo === 'veiculo' ? (/moto|scooter|pcx|biz|cg|fan|nmax|bros/i.test((b.subtipo || '') + ' ' + (b.nome || '')) ? 'bi-scooter' : 'bi-car-front') : 'bi-box-seam';

const FORMAS_CONTA = ['debito', 'pix', 'dinheiro', 'transferencia', 'beneficio', 'pix_parcelado'];
const FORMAS_CARTAO = ['credito', 'credito_parcelado', 'pix_credito'];
const FORMAS_PARCELAVEIS = ['credito_parcelado', 'pix_parcelado', 'pix_credito'];
const FORMAS_RECEITA = ['pix', 'transferencia', 'dinheiro', 'debito', 'beneficio', 'credito'];
const NOME_RECEITA = { pix: 'Pix recebido', transferencia: 'Transferência / depósito', dinheiro: 'Dinheiro', debito: 'Crédito em conta', beneficio: 'Crédito/recarga no benefício', credito: 'Estorno no cartão' };

/* o que você mais usa (para já vir preenchido) */
function contaPadrao() {
  const usada = DB.valor(`SELECT p.conta_id FROM parcelas p JOIN contas c ON c.id=p.conta_id WHERE c.ativo=1 AND c.tipo NOT IN ('Benefício','Carteira') AND p.origem='conta' AND p.data>=? GROUP BY p.conta_id ORDER BY COUNT(*) DESC LIMIT 1`, [addDias(HOJE, -120)]);
  if (usada) return usada;
  const ac = contas();
  return (ac.find(a => ['Conta corrente', 'Conta digital', 'Conta salário'].includes(a.tipo)) || ac.find(a => a.tipo !== 'Benefício') || {}).id || '';
}
function cartaoPadrao() {
  return DB.valor("SELECT l.cartao_id FROM lancamentos l JOIN cartoes c ON c.id=l.cartao_id WHERE c.ativo=1 AND l.importacao_id IS NULL AND l.assinatura_id IS NULL ORDER BY l.id DESC LIMIT 1") || cartoes()[0]?.id || '';
}
function formaPadrao() {
  const f = DB.valor("SELECT forma FROM lancamentos WHERE tipo='D' AND importacao_id IS NULL AND assinatura_id IS NULL AND forma NOT IN ('beneficio') ORDER BY id DESC LIMIT 1");
  return f || (cartoes().length ? 'credito' : 'pix');
}
const opcoesContas = (sel, filtro) => `<option value="">— sem conta —</option>` + contas(sel).filter(filtro || (() => true)).map(a => `<option value="${a.id}" ${a.id == sel ? 'selected' : ''}>${esc(nomeContaCurto(a))}${marcaArq(a)}</option>`).join('');
const opcoesCartoes = sel => cartoes(sel).map(c => `<option value="${c.id}" ${c.id == sel ? 'selected' : ''}>${esc(c.nome)}${c.final4 ? ' •••• ' + esc(c.final4) : ''}${marcaArq(c)}</option>`).join('');

/* campos de taxa/câmbio (usados no lançamento e na assinatura) */
function camposTaxa(t) {
  const ligado = (t.iof_pct > 0 || t.taxa_fixa > 0 || t.valor_moeda > 0);
  return `
      <div class="col-12 f-taxa-sw"><div class="form-check form-switch">
        <input class="form-check-input" type="checkbox" role="switch" id="chkTaxa" name="com_taxa" ${ligado ? 'checked' : ''}>
        <label class="form-check-label" for="chkTaxa">Cobrança internacional ou com taxa (IOF, câmbio, tarifa)</label></div></div>
      <div class="col-12 col-sm-4 f-taxa"><label class="form-label">Moeda da cobrança</label><select class="form-select" name="moeda">
        ${[['', 'Real (R$)'], ['USD', 'Dólar (US$)'], ['EUR', 'Euro (€)'], ['GBP', 'Libra (£)']].map(([v, n]) => `<option value="${v}" ${(t.moeda || '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="col-6 col-sm-4 f-taxa f-moeda"><label class="form-label">Valor na moeda</label>${campoM('moeda', 'valor_moeda', t.valor_moeda ?? '', `data-prefixo="${PREFIXO_MOEDA[t.moeda] || ''}"`)}</div>
      <div class="col-6 col-sm-4 f-taxa f-moeda"><label class="form-label">Cotação (R$)</label>${campoM('cot', 'cotacao', t.cotacao ?? '')}</div>
      <div class="col-6 f-taxa"><label class="form-label">IOF (%)</label>${campoM('pct', 'iof_pct', ligado ? t.iof_pct : 3.5)}</div>
      <div class="col-6 f-taxa"><label class="form-label">Outra taxa fixa (R$)</label>${campoM('dinheiro', 'taxa_fixa', t.taxa_fixa || 0)}</div>
      <div class="col-12 f-taxa"><div class="mini">IOF sobre compras internacionais no cartão: 3,5% (Decreto 12.499/2025). Vale também para serviços cobrados de empresas do exterior, mesmo quando o preço aparece em reais (ex.: ChatGPT, Netflix pagos no cartão). Confira na sua fatura.</div></div>`;
}
function atualizarTaxa(f) {
  const lig = f.com_taxa.checked, temMoeda = lig && !!f.moeda.value;
  f.querySelectorAll('.f-taxa').forEach(e => e.classList.toggle('d-none', !lig));
  f.querySelectorAll('.f-moeda').forEach(e => e.classList.toggle('d-none', !temMoeda));
  const pref = PREFIXO_MOEDA[f.moeda.value] || '';
  if (f.valor_moeda.dataset.prefixo !== pref) { f.valor_moeda.dataset.prefixo = pref; if (f.valor_moeda.value) setM(f.valor_moeda, num(f.valor_moeda.value)); }
  const vm = num(f.valor_moeda.value), ct = num(f.cotacao.value);
  if (temMoeda && vm > 0 && ct > 0) { setM(f.valor, r2(vm * ct)); f.valor.readOnly = true; }
  else f.valor.readOnly = false;
}
function lerTaxa(f) {
  if (!f.com_taxa.checked) return { moeda: null, valor_moeda: null, cotacao: null, iof_pct: 0, taxa_fixa: 0 };
  const moeda = f.moeda.value || null;
  return { moeda, valor_moeda: moeda ? r2(num(f.valor_moeda.value)) || null : null, cotacao: moeda ? num(f.cotacao.value) || null : null, iof_pct: Math.max(0, num(f.iof_pct.value)), taxa_fixa: r2(Math.max(0, num(f.taxa_fixa.value))) };
}
const encargoDe = d => r2((d.valor || 0) * (d.iof_pct || 0) / 100 + (d.taxa_fixa || 0));

const CAMPOS_LANC = ['tipo', 'descricao', 'valor', 'data', 'categoria_id', 'forma', 'conta_id', 'cartao_id', 'parcelas', 'juros_mes', 'primeira_parcela', 'observacao', 'moeda', 'valor_moeda', 'cotacao', 'iof_pct', 'taxa_fixa', 'bem_id', 'tipo_gasto', 'km', 'litros', 'para_quem', 'comb_tipo', 'tanque_cheio', 'pneu_pos', 'pneu_vida_km'];
/* grava um lançamento novo e as parcelas dele */
function inserirLancamento(d, extra = {}) {
  const cols = [...CAMPOS_LANC, ...Object.keys(extra)];
  const vals = [...CAMPOS_LANC.map(c => d[c] ?? (['parcelas'].includes(c) ? 1 : ['juros_mes', 'iof_pct', 'taxa_fixa'].includes(c) ? 0 : null)), ...Object.values(extra)];
  const lid = DB.exec(`INSERT INTO lancamentos(${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, vals);
  gerarParcelas(lid, d);
  return lid;
}
/* exclui um lançamento e tudo o que depende dele */
// excluir um lançamento que veio do salário/fixo ou que foi ligado a uma linha do banco: escolher o que fazer
function escolherExclusao(l, temReceb) {
  const doFixo = l.assinatura_id && !l.pendente, vinculado = l.chave_importacao && !l.importacao_id;
  const op = [];
  if (doFixo) op.push(['pendente', 'bi-hourglass-split', '#f08c00', 'Voltar para “A confirmar”', 'sai do saldo e fica esperando você confirmar de novo']);
  if (vinculado) op.push(['desvincular', 'bi-link-45deg', '#1c7ed6', 'Desfazer vínculo com o banco', 'o lançamento fica; a linha do extrato volta a aparecer na próxima importação']);
  op.push(['excluir', 'bi-trash', '#e03131', 'Excluir de vez', doFixo ? 'some deste mês (o fixo continua nos próximos)' : 'apaga o lançamento' + (temReceb ? ' (o reembolso recebido continua)' : '')]);
  abrirJanela('Excluir lançamento', `<p class="mini mb-3"><b>${esc(l.descricao)}</b> · ${dinheiro(l.valor)} · ${rotData(l.data)}</p><div class="grade-escolha">${op.map(([v, ic, cor, t, d]) => `<button type="button" class="escolha" style="--ac:${cor}" data-exc="${v}"><span class="ab-ic"><i class="bi ${ic}"></i></span><b>${t}</b><small class="mini">${d}</small></button>`).join('')}</div>`,
    '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>', () => {
      document.querySelectorAll('#janela [data-exc]').forEach(b => b.onclick = async () => {
        const v = b.dataset.exc;
        await DB.transacao(() => {
          if (v === 'pendente') { DB.exec('UPDATE lancamentos SET pendente=1, chave_importacao=NULL WHERE id=?', [l.id]); DB.exec('UPDATE parcelas SET pendente=1 WHERE lancamento_id=?', [l.id]); }
          else if (v === 'desvincular') DB.exec('UPDATE lancamentos SET chave_importacao=NULL WHERE id=?', [l.id]);
          else { DB.exec('DELETE FROM recebimentos WHERE lancamento_id=?', [l.id]); excluirLancamentoBD(l.id); }
        });
        fecharJanela(); aviso(v === 'pendente' ? 'Voltou para “A confirmar”.' : v === 'desvincular' ? 'Vínculo desfeito: a linha do banco aparece de novo na próxima importação.' : 'Lançamento excluído.'); render();
      });
    });
}
// fixo parado/apagado: o que ainda estava "a confirmar" sai (nunca contou no saldo); se o fixo voltar, é lançado de novo
function removerPendentesFixo(aid) {
  let n = 0;
  DB.todos('SELECT id, data FROM lancamentos WHERE assinatura_id=? AND pendente=1', [aid]).forEach(l => {
    DB.exec('DELETE FROM recebimentos WHERE lancamento_id=?', [l.id]); excluirLancamentoBD(l.id);
    DB.exec('DELETE FROM assinatura_meses WHERE assinatura_id=? AND competencia=?', [aid, l.data.slice(0, 7)]); n++;
  });
  return n;
}
// apaga uma conta e tudo que é dela, soltando o que só aponta para ela (o banco recusa apagar se algo ainda apontar)
function excluirContaBD(id) {
  DB.todos('SELECT id FROM assinaturas WHERE conta_id=?', [id]).forEach(a => removerPendentesFixo(a.id));
  DB.todos('SELECT id FROM lancamentos WHERE conta_id=?', [id]).forEach(x => { DB.exec('DELETE FROM recebimentos WHERE lancamento_id=?', [x.id]); excluirLancamentoBD(x.id); });
  DB.exec('DELETE FROM parcelas WHERE conta_id=?', [id]);
  DB.exec('DELETE FROM ajustes_saldo WHERE conta_id=?', [id]);
  DB.exec('UPDATE assinaturas SET ativo=0, conta_id=NULL WHERE conta_id=?', [id]);
  ['renegociacoes', 'pagamentos_fatura', 'reembolsos', 'recebimentos'].forEach(t => DB.exec(`UPDATE ${t} SET conta_id=NULL WHERE conta_id=?`, [id]));
  DB.exec('DELETE FROM contas WHERE id=?', [id]);
}
function excluirEmpresaBD(id) {
  DB.todos('SELECT id FROM assinaturas WHERE empresa_id=?', [id]).forEach(a => removerPendentesFixo(a.id));
  DB.exec('UPDATE assinaturas SET ativo=0, empresa_id=NULL, arquivo_ref=NULL WHERE empresa_id=?', [id]);
  DB.exec('UPDATE planos_saude SET empresa_id=NULL WHERE empresa_id=?', [id]);
  // cartões benefício criados para ela e nunca usados também saem
  DB.todos("SELECT id FROM contas WHERE tipo='Benefício' AND benef_empresa_id=?", [id]).forEach(c => {
    const usado = DB.valor('SELECT COUNT(*) FROM parcelas WHERE conta_id=? AND pendente=0', [c.id]);
    if (usado) DB.exec('UPDATE contas SET benef_empresa_id=NULL WHERE id=?', [c.id]);
    else excluirContaBD(c.id);
  });
  DB.exec('DELETE FROM empresas WHERE id=?', [id]);
}
function excluirLancamentoBD(lid) {
  DB.exec('DELETE FROM parcelas WHERE lancamento_id=?', [lid]);
  DB.exec('DELETE FROM itens_servico WHERE lancamento_id=?', [lid]);
  DB.exec("DELETE FROM reembolsos WHERE lancamento_id=? AND status='pendente'", [lid]);
  DB.exec("UPDATE reembolsos SET lancamento_id=NULL WHERE lancamento_id=?", [lid]);
  DB.exec("UPDATE reembolsos SET receita_id=NULL, status='pendente', data_recebido=NULL WHERE receita_id=?", [lid]);   // a receita do reembolso sumiu: volta a ficar a receber
  DB.exec('UPDATE recebimentos SET lancamento_id=NULL WHERE lancamento_id=?', [lid]);   // holerite ligado a ele (sem isso o banco recusa apagar)
  DB.exec('DELETE FROM lancamentos WHERE id=?', [lid]);
}

/* ---- blocos do formulário: patrimônio, serviços, reembolso, benefício ---- */
// com um bem escolhido, o "Tipo de gasto" substitui a categoria (ela é preenchida sozinha)
const catDoBem = (b, tg) => ehImposto(tg) ? 'Impostos e taxas' : b.tipo === 'veiculo' ? 'Veículos' : b.tipo === 'imovel' ? 'Moradia' : 'Outros';
function camposBem(t) {
  const bs = bens(t.bem_id);
  return `
      <div class="col-12 f-desp"><label class="form-label">Patrimônio (opcional)</label><select class="form-select" name="bem_id"><option value="">— não relacionar a um bem —</option>${bs.map(b => `<option value="${b.id}" ${b.id == t.bem_id ? 'selected' : ''}>${esc(b.nome)}${marcaArq(b)}${b.subtipo ? ' (' + esc(b.subtipo) + ')' : ''}</option>`).join('')}</select>
        ${bs.length ? '' : ''}</div>
      <div class="col-12 f-dup d-none"><div class="alert alert-warning py-2 small mb-0"><i class="bi bi-exclamation-triangle"></i> <span class="dup-txt"></span></div></div>
      <div class="col-sm-6 f-tg"><label class="form-label lbl-tg">Tipo de gasto</label><select class="form-select" name="tipo_gasto" data-atual="${esc(t.tipo_gasto || '')}"></select></div>
      <div class="col-6 col-sm-3 f-km"><label class="form-label">Km no dia</label>${campoM('km', 'km', t.km ?? '', 'maxlength="7" placeholder="Ex.: 15230"')}</div>
      <div class="col-6 col-sm-3 f-litros"><label class="form-label">Litros</label>${campoM('lt', 'litros', t.litros ?? '')}</div>
      <div class="col-6 col-sm-4 f-litros"><label class="form-label">Combustível</label><select class="form-select" name="comb_tipo">${COMBUSTIVEIS.map(c => `<option ${c === (t.comb_tipo || 'Gasolina') ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div class="col-6 col-sm-8 f-litros d-flex align-items-end"><div class="form-check mb-2"><input class="form-check-input" type="checkbox" id="chkTanque" name="tanque_cheio" ${t.tanque_cheio === 0 ? '' : 'checked'}><label class="form-check-label" for="chkTanque">Completei o tanque (usado no cálculo do consumo)</label></div></div>
      <div class="col-6 f-pneu"><label class="form-label">Posição do pneu</label><select class="form-select" name="pneu_pos">${POSICOES_PNEU.map(c => `<option ${c === t.pneu_pos ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div class="col-6 f-pneu"><label class="form-label">Vida útil estimada (km)</label>${campoM('km', 'pneu_vida_km', t.pneu_vida_km ?? '', 'maxlength="6" placeholder="Ex.: 20000"')}</div>
      <div class="col-12 f-itens"><label class="form-label">Serviços e peças (opcional, para detalhar)</label><div id="itensServ"></div>
        <button type="button" class="btn btn-sm btn-outline-secondary" id="btnAddItem"><i class="bi bi-plus-lg me-1"></i>Adicionar serviço/peça</button>
        <div class="mini mt-1" id="somaItens"></div></div>`;
}
const linhaItem = (it = {}) => `<div class="row g-2 mb-2 item-serv"><div class="col-7"><input class="form-control" name="item_desc" maxlength="80" placeholder="Ex.: Óleo, filtro, mão de obra" value="${esc(it.descricao || '')}"></div><div class="col-4">${campoM('dinheiro', 'item_valor', it.valor ?? '')}</div><div class="col-1 d-flex"><button type="button" class="btn btn-outline-danger btn-sm w-100 px-0 rem-item" aria-label="Remover item">×</button></div></div>`;
const ehEu = p => !p || /^(eu|eu mesmo|eu mesma|meu|minha|meu plano|para mim)$/i.test(String(p).trim()) || normTxt(p) === normTxt(TITULAR_PADRAO) || (typeof DB !== 'undefined' && normTxt(p) === normTxt(titular()));
const pessoasCad = () => DB.todos('SELECT * FROM pessoas WHERE ativo=1 ORDER BY nome');
const pessoaPorNome = n => DB.um('SELECT * FROM pessoas WHERE lower(nome)=lower(?)', [String(n || '').trim()]);
function pessoasConhecidas() {
  return DB.todos(`SELECT nome p FROM pessoas WHERE ativo=1 UNION SELECT pessoa p FROM reembolsos UNION SELECT reemb_pessoa FROM assinaturas WHERE reemb_pessoa IS NOT NULL
    UNION SELECT para_quem FROM lancamentos WHERE para_quem IS NOT NULL UNION SELECT para_quem FROM assinaturas WHERE para_quem IS NOT NULL ORDER BY 1`).map(x => x.p).filter(p => p && !ehEu(p) && pessoaPorNome(p)?.ativo !== 0);
}
/* “para quem é”: botões Eu / pessoas cadastradas / + Pessoa (sem digitar) */
function camposParaQuem(t, rotulo = 'Para quem é este gasto') {
  const atual = ehEu(t.para_quem) ? 'Eu' : t.para_quem.trim();
  const nomes = pessoasCad().map(p => p.nome);
  if (atual !== 'Eu' && !nomes.some(n => n.toLowerCase() === atual.toLowerCase())) nomes.push(atual);
  return `<div class="col-12 f-desp"><label class="form-label">${rotulo}</label>
        <input type="hidden" name="para_quem" value="${esc(atual)}">
        <div class="d-flex flex-wrap gap-2 chips-pq">${['Eu', ...nomes].map(n => chipPessoa(n, n === atual)).join('')}<button type="button" class="btn btn-sm rounded-pill btn-outline-dark" data-pq-novo="1"><i class="bi bi-plus-lg"></i> Pessoa</button></div>
        <div class="input-group input-group-sm mt-2 d-none pq-novo"><input class="form-control" maxlength="40" placeholder="Nome (ex.: Mãe, Irmão, Empresa)"><button type="button" class="btn btn-dark" data-pq-add="1">Adicionar</button></div>
        <div class="mini mt-1 pq-dica">${atual === 'Eu' ? `Gasto seu (${esc(titular())}).` : `Gasto de ${esc(atual)}: fica separado dos seus gastos.`}</div></div>`;
}
const TITULAR_PADRAO = ''; // sem nome fixo no código: vem do cadastro (Pessoas ou Acesso)
const titular = () => { try { const t = cfg('titular_nome', TITULAR_PADRAO); if (t) return t; const a = JSON.parse(cfg('acesso', 'null') || 'null'); return (a && a.nome) || 'Eu'; } catch (e) { return 'Eu'; } };
const rotuloEu = () => { const n = titular().split(' ')[0]; return !n || n === 'Eu' ? 'Eu' : n + ' (eu)'; };
/* lista de pessoas para “quem reembolsa” (com opção de cadastrar outra) */
function selectPessoa(nome, valor, extra = '') {
  const nomes = pessoasConhecidas();
  if (valor && !ehEu(valor) && !nomes.some(n => n.toLowerCase() === String(valor).toLowerCase())) nomes.push(valor);
  return `<select class="form-select sel-pessoa" name="${nome}" ${extra}><option value="">— escolha —</option>${nomes.map(n => `<option ${String(valor || '').toLowerCase() === n.toLowerCase() ? 'selected' : ''}>${esc(n)}</option>`).join('')}<option value="__nova">+ Outra pessoa…</option></select>`;
}
document.addEventListener('change', async e => {
  const sel = e.target.closest && e.target.closest('.sel-pessoa');
  if (!sel || sel.value !== '__nova') return;
  const box = document.createElement('div');
  box.className = 'input-group input-group-sm mt-2 nova-pessoa';
  box.innerHTML = '<input class="form-control" maxlength="40" placeholder="Nome (ex.: Mãe, Empresa)"><button type="button" class="btn btn-dark">Adicionar</button>';
  sel.after(box); box.querySelector('input').focus();
  const add = async () => {
    const n = box.querySelector('input').value.trim(); if (!n || ehEu(n)) return;
    if (!pessoaPorNome(n)) await DB.transacao(() => DB.exec('INSERT INTO pessoas(nome) VALUES (?)', [n]));
    if (![...sel.options].some(o => o.value === n)) sel.querySelector('option[value=__nova]').insertAdjacentHTML('beforebegin', `<option>${esc(n)}</option>`);
    sel.value = n; box.remove(); sel.dispatchEvent(new Event('input', { bubbles: true }));
  };
  box.querySelector('button').onclick = add;
  box.querySelector('input').addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); add(); } });
});
const chipPessoa = (n, ativo) => `<button type="button" class="btn btn-sm rounded-pill ${ativo ? 'btn-warning fw-semibold' : 'btn-outline-secondary'}" data-pq="${esc(n)}" ${n === 'Eu' ? `title="${esc(titular())}"` : ''}><i class="bi ${n === 'Eu' ? 'bi-person-check' : 'bi-person'} me-1"></i>${esc(n === 'Eu' ? rotuloEu() : n)}</button>`;
function escolherPessoa(form, nome) {
  const h = form.querySelector('[name=para_quem]'); if (!h) return;
  h.value = nome;
  form.querySelectorAll('[data-pq]').forEach(b => { const on = b.dataset.pq === nome; b.classList.toggle('btn-warning', on); b.classList.toggle('fw-semibold', on); b.classList.toggle('btn-outline-secondary', !on); });
  const dica = form.querySelector('.pq-dica'); if (dica) dica.textContent = ehEu(nome) ? `Gasto seu (${titular()}).` : `Gasto de ${nome}: fica separado dos seus gastos.`;
  h.dispatchEvent(new Event('input', { bubbles: true }));
}
document.addEventListener('click', async e => {
  const chip = e.target.closest('[data-pq]');
  if (chip) { const f = chip.closest('form'); if (f) { f.querySelector('[name=para_quem]').dataset.manual = '1'; escolherPessoa(f, chip.dataset.pq); } return; }
  if (e.target.closest('[data-pq-novo]')) { const box = e.target.closest('form').querySelector('.pq-novo'); box.classList.toggle('d-none'); box.querySelector('input').focus(); return; }
  if (e.target.closest('[data-pq-add]')) {
    const f = e.target.closest('form'), inp = f.querySelector('.pq-novo input'), nome = inp.value.trim();
    if (!nome || ehEu(nome)) return;
    if (!pessoaPorNome(nome)) await DB.transacao(() => DB.exec('INSERT INTO pessoas(nome) VALUES (?)', [nome]));
    if (!f.querySelector(`[data-pq="${CSS.escape(nome)}"]`)) f.querySelector('[data-pq-novo]').insertAdjacentHTML('beforebegin', chipPessoa(nome, false));
    inp.value = ''; f.querySelector('.pq-novo').classList.add('d-none');
    f.querySelector('[name=para_quem]').dataset.manual = '1'; escolherPessoa(f, nome);
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('.pq-novo')) { e.preventDefault(); e.target.closest('.pq-novo').querySelector('[data-pq-add]').click(); } });
function camposReembolso(r) {
  const pessoas = pessoasConhecidas();
  const travado = r && r.status === 'recebido';
  return `
      <div class="col-12 f-desp"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="chkReemb" name="com_reemb" ${r ? 'checked' : ''} ${travado ? 'disabled' : ''}><label class="form-check-label" for="chkReemb">Alguém vai me reembolsar este gasto</label></div>
        ${travado ? `<div class="mini mt-1 pos">Reembolso de ${dinheiro(r.valor)} já recebido de ${esc(r.pessoa)} em ${rotData(r.data_recebido)}.</div>` : ''}</div>
      <div class="col-sm-6 f-reemb"><label class="form-label">Quem vai reembolsar</label>${selectPessoa('reemb_pessoa', r?.pessoa || '', travado ? 'disabled' : '')}</div>
      <div class="col-sm-6 f-reemb"><label class="form-label">Valor a receber</label>${campoM('dinheiro', 'reemb_valor', r?.valor ?? '', travado ? 'disabled' : '')}<div class="mini mt-1">Já vem com o valor total; mude só se o reembolso for parcial.</div></div>`;
}
/* ---- pagamento dividido: várias formas na mesma compra ---- */
function camposDivisao(semBenef) {
  return `
      ${semBenef ? '' : '<div class="col-12 f-benef"><div class="previa" id="infoBenef"></div></div>'}
      <div class="col-12 f-div-sw"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="chkDiv" name="dividir"><label class="form-check-label" for="chkDiv">Dividir o pagamento (benefício, débito, Pix, dinheiro, um ou mais cartões…)</label></div></div>
      <div class="col-12 f-div"><div id="partes"></div>
        <div class="d-flex flex-wrap gap-2"><button type="button" class="btn btn-sm btn-outline-dark" id="btnAddParte"><i class="bi bi-plus-lg"></i> Adicionar forma</button><button type="button" class="btn btn-sm btn-outline-success" id="btnCompletar"><i class="bi bi-magic"></i> Completar com o que falta</button></div>
        <div class="previa mt-2" id="somaPartes"></div></div>`;
}
const FORMAS_DIV = ['beneficio', 'debito', 'pix', 'dinheiro', 'transferencia', 'credito', 'credito_parcelado', 'pix_credito', 'pix_parcelado'];
function linhaParte(p = {}) {
  const fm = formas(), nome = c => fm.find(x => x.codigo === c)?.nome || c;
  return `<div class="parte painel p-2 mb-2"><div class="row g-2 align-items-end">
    <div class="col-12 col-sm-4"><label class="form-label small mb-1">Forma</label><select class="form-select form-select-sm" name="p_forma">${FORMAS_DIV.filter(c => formaAtiva(c) || c === p.forma).map(c => `<option value="${c}" ${c === (p.forma || 'pix') ? 'selected' : ''}>${esc(nome(c))}</option>`).join('')}</select></div>
    <div class="col-12 col-sm-4 p-conta"><label class="form-label small mb-1 p-lbl">Conta</label><select class="form-select form-select-sm" name="p_conta" data-sel="${p.conta_id || ''}"></select></div>
    <div class="col-12 col-sm-4 p-cartao"><label class="form-label small mb-1">Cartão</label><select class="form-select form-select-sm" name="p_cartao">${opcoesCartoes(p.cartao_id || cartaoPadrao())}</select></div>
    <div class="col-6 col-sm-3"><label class="form-label small mb-1">Valor</label>${campoM('dinheiro', 'p_valor', p.valor ?? '')}</div>
    <div class="col-4 col-sm-2 p-parc"><label class="form-label small mb-1">Parcelas</label>${campoM('int', 'p_parcelas', p.parcelas || 2, 'data-min="1" data-max="120" maxlength="3"')}</div>
    <div class="col-2 col-sm-1 ms-auto"><button type="button" class="btn btn-sm btn-outline-danger w-100 rem-parte" aria-label="Remover esta forma">×</button></div>
    <div class="col-12 mini p-info"></div></div></div>`;
}
function lerPartes(f) {
  return [...f.querySelectorAll('.parte')].map(el => {
    const forma = el.querySelector('[name=p_forma]').value, cartao = FORMAS_CARTAO.includes(forma);
    return { el, forma, conta_id: cartao ? null : Number(el.querySelector('[name=p_conta]').value) || null, cartao_id: cartao ? Number(el.querySelector('[name=p_cartao]').value) || null : null,
      valor: r2(num(el.querySelector('[name=p_valor]').value)), parcelas: FORMAS_PARCELAVEIS.includes(forma) ? Math.max(1, int(el.querySelector('[name=p_parcelas]').value)) : 1 };
  });
}
function rotParte(p) {
  if (FORMAS_CARTAO.includes(p.forma)) { const c = cartao(p.cartao_id); return (c ? c.nome : 'cartão') + (p.parcelas > 1 ? ` ${p.parcelas}x` : ''); }
  if (p.forma === 'beneficio') return conta(p.conta_id)?.nome || 'benefício';
  return { debito: 'débito', pix: 'Pix', dinheiro: 'dinheiro', transferencia: 'transferência', pix_parcelado: `Pix ${p.parcelas}x` }[p.forma] || p.forma;
}
function abrirLancamento(id, padrao = {}) {
  const l = id ? DB.um('SELECT * FROM lancamentos WHERE id=?', [id]) : null;
  if (id && !l) return aviso('Lançamento não encontrado.');
  if (l && l.importacao_id) return abrirLancamentoImportado(l);
  if (l) { const rec = DB.valor('SELECT id FROM recebimentos WHERE lancamento_id=?', [l.id]); if (rec) return abrirRecebimento(rec); }
  const cs = cartoes(), ac = contas();
  const t = l || Object.assign({ tipo: 'D', data: HOJE, forma: formaPadrao(), parcelas: 2, juros_mes: 0, categoria_id: catId('Outros'), conta_id: contaPadrao(), cartao_id: (V.tela === 'cartoes' && V.cartao) || cartaoPadrao(), primeira_parcela: addMData(HOJE, 1), iof_pct: 0, taxa_fixa: 0 }, padrao);
  const r = l ? DB.um('SELECT * FROM reembolsos WHERE lancamento_id=? ORDER BY id LIMIT 1', [l.id]) : null;
  const itens = l ? DB.todos('SELECT * FROM itens_servico WHERE lancamento_id=? ORDER BY id', [l.id]) : [];
  const corpo = `
    <div class="btn-group seg-check w-100 mb-3" role="group">
      <input type="radio" class="btn-check" name="tipo" id="tD" value="D" ${t.tipo !== 'R' ? 'checked' : ''}><label class="btn btn-outline-danger" for="tD"><i class="bi bi-dash-circle me-1"></i>Despesa</label>
      <input type="radio" class="btn-check" name="tipo" id="tR" value="R" ${t.tipo === 'R' ? 'checked' : ''}><label class="btn btn-outline-success" for="tR"><i class="bi bi-plus-circle me-1"></i>Receita</label>
    </div>
    ${l && l.grupo_id ? (() => { const g = DB.todos('SELECT id, descricao, valor FROM lancamentos WHERE grupo_id=? ORDER BY id', [l.grupo_id]); return `<div class="alert alert-info py-2 small"><i class="bi bi-diagram-2 me-1"></i>Este gasto foi pago em <b>${g.length} formas</b>: ${g.map(x => `${esc(x.descricao.split(' – ').pop())} ${dinheiro(x.valor)}`).join(' + ')} = <b>${dinheiro(g.reduce((a, x) => a + x.valor, 0))}</b>. Aqui você edita só esta parte.</div>`; })() : ''}
    ${l && l.assinatura_id ? '<div class="alert alert-info py-2 small">Lançado automaticamente por “Salário e fixos”. Ajuste aqui só este mês; para mudar os próximos, edite o item em Salário e fixos.</div>' : ''}
    <div class="row g-3">
      <div class="col-12"><div class="valor-hero"><label class="form-label mb-1" for="valorHero">Quanto?</label>${campoM('dinheiro', 'valor', t.valor ?? '', 'required id="valorHero"')}
        <div class="datas-rap"><button type="button" class="chip-data" data-dia="0">Hoje</button><button type="button" class="chip-data" data-dia="-1">Ontem</button><input class="form-control form-control-sm" name="data" type="date" required value="${t.data}" aria-label="Data"></div></div></div>
      <div class="col-12"><label class="form-label">Descrição</label><input class="form-control" name="descricao" maxlength="120" list="listaDescr" autocomplete="off" value="${esc(t.descricao || '')}" placeholder="Opcional · se vazio, usa o nome da categoria"><datalist id="listaDescr">${DB.todos("SELECT descricao FROM lancamentos WHERE importacao_id IS NULL GROUP BY lower(descricao) ORDER BY MAX(id) DESC LIMIT 40").map(x => `<option value="${esc(x.descricao.split(' – ')[0])}">`).join('')}</datalist></div>
      <div class="col-12 f-forma"><label class="form-label lbl-forma">Pagou com</label><div class="chips-sel" id="chipsForma"></div><select class="form-select d-none" name="forma"></select></div>
      <div class="col-12 f-cat"><label class="form-label">Categoria</label><div class="chips-sel" id="chipsCat"></div><select class="form-select mt-2 d-none" name="categoria_id">${categorias(t.categoria_id).map(c => `<option value="${c.id}" data-tipo="${c.tipo}" ${c.id == t.categoria_id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></div>
      <div class="col-12 f-conta"><label class="form-label lbl-conta">Conta</label><select class="form-select" name="conta_id" data-sel="${t.conta_id || ''}"></select><div class="mini mt-1 dica-benef d-none"></div></div>
      <div class="col-12 f-cartao"><label class="form-label">Cartão</label><select class="form-select" name="cartao_id">${cs.length ? opcoesCartoes(t.cartao_id) : '<option value="">Cadastre um cartão primeiro</option>'}</select></div>
      <div class="col-12 f-benef"><div class="previa" id="infoBenef"></div></div>
      <div class="col-6 f-parc"><label class="form-label">Nº de parcelas</label>${campoM('int', 'parcelas', t.parcelas > 1 ? t.parcelas : 2, 'data-min="1" data-max="120" maxlength="3"')}</div>
      <div class="col-6 f-parc d-flex align-items-end"><button type="button" class="btn btn-link btn-sm px-0 f-juros-lnk" id="lnkJuros"><i class="bi bi-percent"></i> Tem juros?</button></div>
      <div class="col-6 f-parc f-juros"><label class="form-label">Juros ao mês (%)</label>${campoM('pct', 'juros_mes', t.juros_mes || 0)}</div>
      <div class="col-12 f-prim"><label class="form-label">Vencimento da 1ª parcela</label><input class="form-control" name="primeira_parcela" type="date" value="${t.primeira_parcela || addMData(t.data, 1)}"></div>
      <div class="col-12"><details class="mais-opcoes" ${(l && (l.bem_id || !ehEu(l.para_quem) || r || l.observacao || l.iof_pct > 0 || l.taxa_fixa > 0 || l.valor_moeda > 0)) || padrao.bem_id ? 'open' : ''}><summary><i class="bi bi-sliders"></i><span>Mais opções</span><small id="resumoMais"></small><i class="bi bi-chevron-down seta"></i></summary><div class="row g-3 pt-2">
      ${l ? '' : camposDivisao(true)}
      ${camposBem(t)}
      ${camposParaQuem(t)}
      ${camposReembolso(r)}
      ${camposTaxa(t)}
      <div class="col-12"><label class="form-label">Observação</label><input class="form-control" name="observacao" maxlength="200" value="${esc(t.observacao || '')}"></div>
      </div></details></div>
      <div class="col-12 f-arec"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="chkARec" name="a_receber" ${t.pendente || padrao.a_receber ? 'checked' : ''}><label class="form-check-label" for="chkARec">Ainda vou receber (só entra no saldo quando eu confirmar)</label></div></div>
      <div class="col-12 f-arec f-dequem"><label class="form-label">Quem vai pagar</label><input class="form-control" name="de_quem" list="listaDeQuem" maxlength="60" value="${esc(t.de_quem || '')}" placeholder="Ex.: João, Empresa X"><datalist id="listaDeQuem">${[...pessoasCad().map(x => x.nome), ...empresas().map(x => x.nome)].map(v => `<option value="${esc(v)}">`).join('')}</datalist></div>
    </div>
    <div class="previa mt-3" id="previa"></div>
    <div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${l ? `<div class="me-auto d-flex gap-2"><button type="button" class="btn btn-outline-danger" id="btnExcluir"><i class="bi bi-trash"></i> ${l.grupo_id ? 'Excluir esta parte' : 'Excluir'}</button>${l.grupo_id ? '<button type="button" class="btn btn-outline-danger" id="btnExcluirGrupo">Excluir todas</button>' : ''}</div>` : ''}
    <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
    <button type="submit" class="btn btn-warning fw-semibold">Salvar</button>`;

  abrirJanela(l ? 'Editar lançamento' : 'Novo lançamento', corpo, rodape, f => {
    const fm = formas();
    const nomeForma = c => fm.find(x => x.codigo === c)?.nome || c;
    let tipoAnterior = null;
    $('#itensServ').innerHTML = itens.map(linhaItem).join('');
    $('#btnAddItem').onclick = () => { $('#itensServ').insertAdjacentHTML('beforeend', linhaItem()); $('#itensServ .item-serv:last-child input').focus(); atualizar(); };
    $('#itensServ').addEventListener('click', e => { const b = e.target.closest('.rem-item'); if (b) { b.closest('.item-serv').remove(); atualizar(); } });
    f.valor.addEventListener('input', () => { f.valor.dataset.manual = '1'; });
    if (l) f.valor.dataset.manual = '1';
    f.categoria_id.addEventListener('change', () => { f.categoria_id.dataset.manual = '1'; });
    if (l) f.categoria_id.dataset.manual = '1';
    const setCat = nome => { if (f.categoria_id.dataset.manual) return; const id = catId(nome); if (id) f.categoria_id.value = id; };
    let bemAnterior = f.bem_id.value, tgAnterior = null;
    const dividindo = () => !!(f.dividir && f.dividir.checked);
    if (f.dividir) {
      const total = () => r2(num(f.valor.value));
      // a 1ª parte fica com o que falta, até você mexer nela
      const rebalancear = () => { const ps = lerPartes(f); if (!ps.length || ps[0].el.dataset.manual) return; const outros = r2(ps.slice(1).reduce((a, p) => a + p.valor, 0)); setM(ps[0].el.querySelector('[name=p_valor]'), Math.max(0, r2(total() - outros))); };
      f.dividir.addEventListener('change', () => {
        if (f.dividir.checked && !f.querySelector('.parte')) {
          const fo = f.forma.value, v = total();
          if (fo === 'beneficio' && f.conta_id.value) { const sb = Math.max(0, saldoConta(Number(f.conta_id.value), f.data.value || HOJE)); const pb = r2(Math.min(v, sb)); $('#partes').innerHTML = linhaParte({ forma: 'beneficio', conta_id: f.conta_id.value, valor: pb }) + linhaParte({ forma: 'pix', conta_id: contaPadrao(), valor: r2(v - pb) }); f.querySelector('.parte').dataset.manual = '1'; }
          else $('#partes').innerHTML = linhaParte({ forma: fo, conta_id: f.conta_id.value, cartao_id: f.cartao_id.value, valor: v, parcelas: int(f.parcelas.value) || 2 }) + linhaParte({ forma: fo === 'dinheiro' ? 'pix' : 'dinheiro', conta_id: contaPadrao(), valor: '' });
        }
        atualizar();
      });
      $('#btnAddParte').onclick = () => { $('#partes').insertAdjacentHTML('beforeend', linhaParte({ forma: 'dinheiro', valor: '' })); rebalancear(); atualizar(); };
      $('#btnCompletar').onclick = () => { const ps = lerPartes(f); if (!ps.length) return; const alvo = ps.find(p => !(p.valor > 0)) || ps[ps.length - 1]; const outros = r2(ps.filter(p => p !== alvo).reduce((a, p) => a + p.valor, 0)); setM(alvo.el.querySelector('[name=p_valor]'), Math.max(0, r2(total() - outros))); atualizar(); };
      $('#partes').addEventListener('click', e => { const b = e.target.closest('.rem-parte'); if (b) { b.closest('.parte').remove(); rebalancear(); atualizar(); } });
      $('#partes').addEventListener('input', e => { const pe = e.target.closest('.parte'); if (pe && e.target.name === 'p_valor') { if (pe === f.querySelector('.parte')) pe.dataset.manual = '1'; else rebalancear(); } });
      f.valor.addEventListener('input', () => { if (dividindo()) rebalancear(); });
    }
    f.com_reemb.addEventListener('change', () => { f.com_reemb.dataset.manual = '1'; });
    f.reemb_pessoa.addEventListener('change', () => { if (f.reemb_pessoa.value !== '__nova') f.reemb_pessoa.dataset.auto = ''; });
    f.reemb_valor.addEventListener('input', () => { f.reemb_valor.dataset.manual = '1'; });
    if (r) f.reemb_valor.dataset.manual = '1';
    f.para_quem.dataset.ant = f.para_quem.value.trim();
    if (!l) f.descricao.addEventListener('change', () => {
      const ant = DB.um("SELECT l.para_quem, l.categoria_id FROM lancamentos l WHERE lower(trim(l.descricao))=lower(trim(?)) AND l.tipo='D' ORDER BY l.id DESC LIMIT 1", [f.descricao.value]);
      if (!ant) { if (!f.categoria_id.dataset.manual && f.descricao.value.trim()) { const c = adivinharCategoria(f.descricao.value, '', f.elements.tipo.value); if (c && c !== catId('Outros')) { f.categoria_id.value = c; f.categoria_id.dispatchEvent(new Event('input', { bubbles: true })); } } return; }
      if (ant.categoria_id && !f.categoria_id.dataset.manual) f.categoria_id.value = ant.categoria_id;
      if (!f.para_quem.dataset.manual) {
        escolherPessoa(f, ehEu(ant.para_quem) ? 'Eu' : ant.para_quem);
        const d = f.querySelector('.pq-dica'); if (d) d.textContent += ' (sugerido pelo último lançamento com essa descrição)';
      }
    });
    let jurosAberto = num(f.juros_mes.value) > 0;
    $('#lnkJuros').onclick = () => { jurosAberto = true; atualizar(); f.juros_mes.focus(); };
    // atalhos de data
    f.querySelectorAll('.chip-data').forEach(bt => bt.onclick = () => { f.data.value = addDias(HOJE, Number(bt.dataset.dia)); f.data.dispatchEvent(new Event('change', { bubbles: true })); });
    // categorias mais usadas viram botões; "Outra" mostra a lista completa
    const ICONE_FORMA = { debito: 'bi-credit-card-2-back', pix: 'bi-x-diamond', dinheiro: 'bi-cash-stack', transferencia: 'bi-arrow-left-right', beneficio: 'bi-basket2', pix_parcelado: 'bi-calendar2-week', credito: 'bi-credit-card', credito_parcelado: 'bi-credit-card-2-front', pix_credito: 'bi-x-diamond' };
    const maisUsadas = tp => DB.todos(`SELECT c.id FROM categorias c LEFT JOIN lancamentos l ON l.categoria_id=c.id AND l.data >= date('now','-12 months') WHERE COALESCE(c.ativo,1)=1 AND (c.tipo=? OR c.tipo='A') GROUP BY c.id ORDER BY COUNT(l.id) DESC, c.nome LIMIT 7`, [tp]).map(x => x.id);
    let catTipo = null, catLista = [];
    $('#chipsCat').addEventListener('click', e => {
      const bt = e.target.closest('button'); if (!bt) return;
      if (bt.dataset.cat === 'outra') { f.categoria_id.classList.toggle('d-none'); bt.classList.toggle('ativo', !f.categoria_id.classList.contains('d-none')); if (!f.categoria_id.classList.contains('d-none')) f.categoria_id.focus(); return; }
      f.categoria_id.value = bt.dataset.cat; f.categoria_id.dataset.manual = '1'; f.categoria_id.classList.add('d-none'); f.categoria_id.dispatchEvent(new Event('change', { bubbles: true }));
    });
    $('#chipsForma').addEventListener('click', e => { const bt = e.target.closest('button'); if (!bt) return; f.forma.value = bt.dataset.forma; f.forma.dispatchEvent(new Event('change', { bubbles: true })); });
    const pintarChips = () => {
      const tp = f.elements.tipo.value;
      if (catTipo !== tp) { catTipo = tp; catLista = maisUsadas(tp); [...f.categoria_id.options].forEach(o => { o.hidden = !(o.dataset.tipo === tp || o.dataset.tipo === 'A' || o.selected); }); }
      const sel = Number(f.categoria_id.value), ids = catLista.includes(sel) || !sel ? catLista : [sel, ...catLista.slice(0, 6)];
      const nomeC = id => f.categoria_id.querySelector(`option[value="${id}"]`)?.textContent || '';
      $('#chipsCat').innerHTML = ids.map(id => `<button type="button" class="chip-op ${id === sel ? 'ativo' : ''}" data-cat="${id}"><i class="bi ${iconeCategoria(nomeC(id))}"></i>${esc(nomeC(id))}</button>`).join('') + `<button type="button" class="chip-op chip-outra ${f.categoria_id.classList.contains('d-none') ? '' : 'ativo'}" data-cat="outra"><i class="bi bi-three-dots"></i>Outra</button>`;
      const CURTO = tp === 'R' ? { pix: 'Pix', transferencia: 'Transferência', dinheiro: 'Dinheiro', debito: 'Na conta', beneficio: 'VR/VA', credito: 'Estorno cartão' } : { debito: 'Débito', pix: 'Pix', dinheiro: 'Dinheiro', transferencia: 'Boleto', beneficio: 'VR/VA', pix_parcelado: 'Pix parcelado', credito: 'Crédito', credito_parcelado: 'Crédito parcelado', pix_credito: 'Pix no crédito' };
      $('#chipsForma').innerHTML = [...f.forma.options].filter(o => o.value !== 'beneficio' || f.forma.dataset.benef).map(o => `<button type="button" class="chip-op ${o.value === f.forma.value ? 'ativo' : ''}" data-forma="${o.value}" title="${esc(o.textContent)}"><i class="bi ${ICONE_FORMA[o.value] || 'bi-wallet2'}"></i>${esc(o.value === 'beneficio' ? f.forma.dataset.benef : CURTO[o.value] || o.textContent)}</button>`).join('');
      f.querySelector('.lbl-forma').textContent = tp === 'R' ? 'Como recebeu' : 'Pagou com';
      f.querySelectorAll('.chip-data').forEach(bt => bt.classList.toggle('ativo', f.data.value === addDias(HOJE, Number(bt.dataset.dia))));
      // resumo do que está ligado em "Mais opções"
      const itens = [];
      if (f.bem_id.value) itens.push(f.bem_id.options[f.bem_id.selectedIndex].text.split(' (')[0]);
      if (f.para_quem && !ehEu(f.para_quem.value)) itens.push('para ' + f.para_quem.value);
      if (f.com_reemb.checked) itens.push('reembolso');
      if (f.com_taxa && f.com_taxa.checked) itens.push('taxa/IOF');
      if (f.observacao.value.trim()) itens.push('observação');
      $('#resumoMais').textContent = itens.length ? itens.join(' · ') : tp === 'R' ? 'observação' : 'patrimônio, para quem, reembolso, taxa';
      f.style.setProperty('--jc', tp === 'R' ? '#2f9e44' : '#4c8bf5');
    };
    const atualizar = () => {
      const tipo = f.elements.tipo.value;
      if (tipo !== tipoAnterior) {
        const atual = tipoAnterior === null ? t.forma : f.forma.value;
        const lista = tipo === 'R' ? FORMAS_RECEITA : [...FORMAS_CONTA, ...FORMAS_CARTAO].filter(c => formaAtiva(c) || c === atual);
        f.forma.innerHTML = lista.map(c => `<option value="${c}" ${c === atual ? 'selected' : ''}>${tipo === 'R' ? NOME_RECEITA[c] : esc(nomeForma(c))}</option>`).join('');
        tipoAnterior = tipo;
      }
      // VR/VA só aparece quando a categoria é de um lugar onde ele é aceito
      const catNomeB = f.categoria_id.options[f.categoria_id.selectedIndex]?.textContent || '';
      const benefOk = contas().filter(a => a.tipo === 'Benefício' && beneficioServe(a, catNomeB));
      const travadoB = l && l.forma === 'beneficio';
      if (f.forma.value === 'beneficio' && !benefOk.length && !travadoB) { const alt = [...f.forma.options].find(o => o.value !== 'beneficio'); if (alt) f.forma.value = alt.value; }
      f.forma.dataset.benef = benefOk.length || travadoB ? (benefOk.length && benefOk.every(a => valeDe(a) === 'VR') ? 'VR' : benefOk.length && benefOk.every(a => valeDe(a) === 'VA') ? 'VA' : 'Benefício') : '';
      const fo = f.forma.value, desp = tipo === 'D';
      const ehCartao = FORMAS_CARTAO.includes(fo);
      const parc = desp && FORMAS_PARCELAVEIS.includes(fo);
      const show = (sel, on) => f.querySelectorAll(sel).forEach(e => e.classList.toggle('d-none', !on));
      // conta: no benefício só aparecem cartões benefício; nas outras formas, as demais contas
      const grupo = fo === 'beneficio' ? 'b' + catNomeB : 'n';
      if (f.conta_id.dataset.grupo !== grupo) {
        const atualC = f.conta_id.value || f.conta_id.dataset.sel;
        const lista = contas(atualC).filter(a => fo === 'beneficio' ? a.tipo === 'Benefício' && (beneficioServe(a, catNomeB) || (travadoB && String(a.id) === String(atualC))) : a.tipo !== 'Benefício');
        f.conta_id.innerHTML = (fo === 'beneficio' && !lista.length ? '<option value="">Cadastre o cartão benefício em Contas</option>' : '<option value="">— sem conta —</option>') + lista.map(a => `<option value="${a.id}">${esc(nomeContaCurto(a))}${marcaArq(a)}</option>`).join('');
        f.conta_id.value = lista.some(a => String(a.id) === String(atualC)) ? atualC : (lista[0]?.id ?? '');
        f.conta_id.dataset.grupo = grupo;
        f.querySelector('.lbl-conta').textContent = fo === 'beneficio' ? 'Cartão benefício' : 'Conta';
      }
      { // VR/VA: onde dá para usar e categoria sugerida
        const dica = f.querySelector('.dica-benef'), cb = fo === 'beneficio' ? conta(f.conta_id.value) : null, k = cb ? valeDe(cb) : null;
        if (dica) { dica.classList.toggle('d-none', !cb); dica.innerHTML = cb ? `<i class="bi ${VALES[k].ic}"></i> <b>${VALES[k].rot}</b>: ${VALES[k].onde}. Saldo separado, fora do dinheiro disponível.` : ''; }
        if (cb && desp && k !== 'OU') setCat(k === 'VA' ? 'Mercado' : 'Alimentação');
      }
      const div = desp && dividindo();
      show('.f-forma', !div); show('.f-conta', !div && !ehCartao); show('.f-cartao', !div && ehCartao);
      show('.f-parc', !div && parc); show('.f-prim', !div && parc && fo === 'pix_parcelado');
      show('.f-juros', !div && parc && jurosAberto); show('.f-juros-lnk', !div && parc && !jurosAberto);
      show('.f-taxa-sw', desp);
      show('.f-desp', desp); show('.f-div-sw', desp && !l); show('.f-div', div);
      // benefício: saldo (e sugestão de dividir quando não cobre)
      const benef = desp && fo === 'beneficio' && !l && !div;
      show('.f-benef', benef);
      if (benef && f.conta_id.value) {
        const sb = saldoConta(Number(f.conta_id.value), f.data.value || HOJE), v = num(f.valor.value), falta = r2(v - Math.max(0, sb));
        $('#infoBenef').innerHTML = `Saldo do benefício em ${rotData(f.data.value || HOJE)}: <b>${dinheiro(sb)}</b>` + (v > 0 ? (falta > 0 ? ` · faltam <b class="neg">${dinheiro(falta)}</b>. <button type="button" class="btn btn-sm btn-outline-dark ms-1" id="btnDividirJa"><i class="bi bi-diagram-2"></i> Pagar o resto com outra forma</button>` : ' · o saldo cobre esta compra.') : '');
        const bd = $('#btnDividirJa'); if (bd) bd.onclick = () => { f.querySelector('.mais-opcoes').open = true; f.dividir.checked = true; f.dividir.dispatchEvent(new Event('change', { bubbles: true })); };
      }
      // partes do pagamento dividido
      if (div) {
        const ps = lerPartes(f), tot = r2(num(f.valor.value)), soma = r2(ps.reduce((a, p) => a + p.valor, 0)), dif = r2(tot - soma);
        ps.forEach(p => {
          const el = p.el, cart = FORMAS_CARTAO.includes(p.forma), sh = (sel, on) => el.querySelectorAll(sel).forEach(x => x.classList.toggle('d-none', !on));
          sh('.p-conta', !cart); sh('.p-cartao', cart); sh('.p-parc', FORMAS_PARCELAVEIS.includes(p.forma));
          const sc = el.querySelector('[name=p_conta]'), g = p.forma === 'beneficio' ? 'b' : 'n';
          if (sc.dataset.grupo !== g) { const atualC = sc.value || sc.dataset.sel, lista = contas(atualC).filter(a => g === 'b' ? a.tipo === 'Benefício' : a.tipo !== 'Benefício'); sc.innerHTML = lista.map(a => `<option value="${a.id}">${esc(nomeContaCompleto(a))}${marcaArq(a)}</option>`).join('') || '<option value="">Cadastre em Contas</option>'; sc.value = lista.some(a => String(a.id) === String(atualC)) ? atualC : (g === 'n' && lista.some(a => a.id == contaPadrao()) ? contaPadrao() : lista[0]?.id ?? ''); sc.dataset.grupo = g; el.querySelector('.p-lbl').textContent = g === 'b' ? 'Cartão benefício' : 'Conta'; }
          let info = '';
          if (p.forma === 'beneficio' && sc.value) { const sb = saldoConta(Number(sc.value), f.data.value || HOJE); info = `Saldo: ${dinheiro(sb)}${p.valor > sb + 0.004 ? ' · <span class="neg">passa do saldo</span>' : ''}`; }
          else if (cart && p.cartao_id) { const c = cartao(p.cartao_id), k = faturaDaCompra(c, f.data.value || HOJE); info = `Entra na fatura de ${rotMes(k)} (vence ${rotData(vencimento(c, k))})${p.parcelas > 1 ? ` · ${p.parcelas}x de ${dinheiro(dividir(p.valor, p.parcelas, 0)[0])}` : ''}`; }
          else if (p.forma === 'pix_parcelado' && p.parcelas > 1) info = `${p.parcelas}x de ${dinheiro(dividir(p.valor, p.parcelas, 0)[0])}`;
          el.querySelector('.p-info').innerHTML = info;
        });
        $('#somaPartes').innerHTML = `Soma das formas: <b>${dinheiro(soma)}</b> de ${dinheiro(tot)}` + (Math.abs(dif) < 0.005 ? ' · <span class="pos">fechou o total ✓</span>' : dif > 0 ? ` · <span class="neg">faltam ${dinheiro(dif)}</span>` : ` · <span class="neg">passou ${dinheiro(-dif)}</span>`);
      }
      // patrimônio / tipo de gasto / impostos
      const b = desp && f.bem_id.value ? bem(Number(f.bem_id.value)) : null;
      if (f.bem_id.value !== bemAnterior) { bemAnterior = f.bem_id.value; if (b) setCat(b.tipo === 'veiculo' ? 'Veículos' : b.tipo === 'imovel' ? 'Moradia' : 'Outros'); }
      const catNome = todasCategorias().find(c => c.id == f.categoria_id.value)?.nome || '';
      const modoTg = b ? b.tipo + (b.uso === 'Em construção' ? '-obra' : '') : catNome === 'Impostos e taxas' ? 'imposto' : '';
      if (f.tipo_gasto.dataset.modo !== modoTg) {
        const lista = modoTg === 'imposto' ? IMPOSTOS_GOVERNO : b ? tiposGastoDoBem(b) : [];
        const atualTg = f.tipo_gasto.value || f.tipo_gasto.dataset.atual;
        f.tipo_gasto.innerHTML = '<option value="">— escolha —</option>' + lista.map(x => `<option ${x === atualTg ? 'selected' : ''}>${esc(x)}</option>`).join('');
        f.tipo_gasto.dataset.modo = modoTg;
        f.querySelector('.lbl-tg').textContent = modoTg === 'imposto' ? 'Qual imposto / taxa' : 'Tipo de gasto';
      }
      if (f.tipo_gasto.value !== tgAnterior) { tgAnterior = f.tipo_gasto.value; if (ehImposto(tgAnterior)) setCat('Impostos e taxas'); }
      if (b) { const id = catId(catDoBem(b, f.tipo_gasto.value)); if (id) f.categoria_id.value = id; }
      show('.f-cat', !b);
      show('.f-tg', desp && !!modoTg);
      show('.f-km', desp && b && b.tipo === 'veiculo');
      if (b && b.tipo === 'veiculo') { const ka = kmAtual(b.id); f.km.placeholder = ka ? `Último: ${ka.toLocaleString('pt-BR')}` : 'Ex.: 15230'; }
      show('.f-litros', desp && b && b.tipo === 'veiculo' && f.tipo_gasto.value === 'Combustível');
      show('.f-pneu', desp && b && b.tipo === 'veiculo' && f.tipo_gasto.value === 'Pneu');
      const regraDup = { IPVA: 'ipva_sp', Licenciamento: 'lic_sp' }[f.tipo_gasto.value];
      const dup = desp && b && regraDup && !(t.assinatura_id) && DB.valor('SELECT COUNT(*) FROM assinaturas WHERE bem_id=? AND regra=? AND ativo=1', [b.id, regraDup]);
      show('.f-dup', !!dup); if (dup) f.querySelector('.dup-txt').textContent = `O ${f.tipo_gasto.value} de ${b.nome} já é lançado sozinho (aba Veículos). Só salve se for um pagamento a mais.`;
      show('.f-itens', desp && mostraItens(f, b));
      show('.f-arec', !desp); show('.f-dequem', !desp && f.a_receber.checked);
      // soma dos serviços/peças
      const its = lerItens(f), soma = r2(its.reduce((a, x) => a + x.valor, 0));
      if (its.length && soma > 0 && !f.valor.dataset.manual) setM(f.valor, soma);
      $('#somaItens').innerHTML = its.length ? `Soma dos itens: <b>${dinheiro(soma)}</b>${Math.abs(soma - num(f.valor.value)) > 0.004 ? ` · diferente do valor do lançamento (${dinheiro(num(f.valor.value))}). <a href="#" id="usarSoma">Usar a soma</a>` : ''}` : '';
      const us = $('#usarSoma'); if (us) us.onclick = e => { e.preventDefault(); setM(f.valor, soma); f.valor.dataset.manual = ''; atualizar(); };
      // para quem / reembolso: gasto de outra pessoa sugere o reembolso por ela
      const pq = f.para_quem.value.trim();
      if (pq !== f.para_quem.dataset.ant) {
        f.para_quem.dataset.ant = pq;
        if (!f.com_reemb.disabled && !f.com_reemb.dataset.manual) {
          const pp = ehEu(pq) ? null : pessoaPorNome(pq);
          const reemb = !ehEu(pq) && (!pp || pp.reembolsa);
          f.com_reemb.checked = reemb;
          if (reemb && (!f.reemb_pessoa.value || f.reemb_pessoa.dataset.auto)) { if (![...f.reemb_pessoa.options].some(o => o.value === pq)) f.reemb_pessoa.querySelector('option[value=__nova]').insertAdjacentHTML('beforebegin', `<option>${esc(pq)}</option>`); f.reemb_pessoa.value = pq; f.reemb_pessoa.dataset.auto = '1'; }
          if (!reemb && f.reemb_pessoa.dataset.auto) f.reemb_pessoa.value = '';
        }
      }
      show('.f-reemb', desp && f.com_reemb.checked);
      atualizarTaxa(f);
      if (f.com_reemb.checked && !f.reemb_valor.disabled && !f.reemb_valor.dataset.manual) { const dd = lerLancamento(f); const tot = r2(parcelasDe(dd).reduce((a, x) => a + x, 0) + encargoDe(dd)); if (tot > 0) setM(f.reemb_valor, tot); }
      $('#previa').innerHTML = previaLancamento(lerLancamento(f));
      pintarChips();
    };
    aoMudar(atualizar);
    { let dataAnt = f.data.value; f.data.addEventListener('change', () => { if (!l || f.primeira_parcela.value === addMData(dataAnt || HOJE, 1)) f.primeira_parcela.value = addMData(f.data.value || HOJE, 1); dataAnt = f.data.value; }); }   // na edição também acompanha, se a 1ª parcela estava no padrão
    atualizar();
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      const temReceb = r && r.status === 'recebido';
      const doFixo = l.assinatura_id && !l.pendente, vinculado = l.chave_importacao && !l.importacao_id;
      if (doFixo || vinculado) return escolherExclusao(l, temReceb);
      if (!confirm('Excluir este lançamento e todas as parcelas dele?' + (temReceb ? ' O reembolso já recebido continua registrado como receita.' : ''))) return;
      await DB.transacao(() => excluirLancamentoBD(l.id));
      fecharJanela(); aviso('Lançamento excluído.'); render();
    };
    const bg = $('#btnExcluirGrupo');
    if (bg) bg.onclick = async () => {
      if (!confirm('Excluir todas as formas de pagamento deste gasto?')) return;
      await DB.transacao(() => DB.todos('SELECT id FROM lancamentos WHERE grupo_id=?', [l.grupo_id]).forEach(x => excluirLancamentoBD(x.id)));
      fecharJanela(); aviso('Pagamento dividido excluído.'); render();
    };
  }, async f => {
    const d = lerLancamento(f);
    const erro = validarLancamento(d);
    if (erro) { $('#erro').textContent = erro; return false; }
    let msg = l ? 'Lançamento atualizado.' : 'Lançamento salvo.';
    await DB.transacao(() => {
      let lid;
      if (l) {
        lid = l.id;
        DB.exec(`UPDATE lancamentos SET ${CAMPOS_LANC.map(c => c + '=?').join(',')} WHERE id=?`, [...CAMPOS_LANC.map(c => d[c]), lid]);
        DB.exec('DELETE FROM parcelas WHERE lancamento_id=?', [lid]);
        gerarParcelas(lid, d);
      } else if (d.partes) {
        const grupo = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        d.partes.forEach((p, i) => {
          const dp = { ...d, forma: p.forma, conta_id: p.conta_id, cartao_id: p.cartao_id, valor: p.valor, parcelas: p.parcelas, juros_mes: 0,
            primeira_parcela: p.forma === 'pix_parcelado' ? addMData(d.data, 1) : null, descricao: `${d.descricao} – ${rotParte(p)}`,
            iof_pct: i === 0 ? d.iof_pct : 0, taxa_fixa: i === 0 ? d.taxa_fixa : 0, moeda: i === 0 ? d.moeda : null, valor_moeda: i === 0 ? d.valor_moeda : null, cotacao: i === 0 ? d.cotacao : null };
          const id_ = inserirLancamento(dp, { grupo_id: grupo });
          if (i === 0) lid = id_;
        });
        msg = 'Pagamento dividido salvo: ' + d.partes.map(p => `${dinheiro(p.valor)} ${rotParte(p)}`).join(' + ') + '.';
      } else lid = inserirLancamento(d);
      salvarExtrasLancamento(lid, d, r);
      const pend = d.tipo === 'R' ? (f.a_receber.checked ? 1 : 0) : (l && l.pendente ? 1 : 0);
      const ids = d.partes && !l ? DB.todos('SELECT id FROM lancamentos WHERE grupo_id=(SELECT grupo_id FROM lancamentos WHERE id=?)', [lid]).map(x => x.id) : [lid];
      ids.forEach(x => { DB.exec('UPDATE lancamentos SET pendente=?, de_quem=? WHERE id=?', [pend, d.tipo === 'R' && pend ? (f.de_quem.value.trim() || null) : null, x]); DB.exec('UPDATE parcelas SET pendente=? WHERE lancamento_id=?', [pend, x]); });
      if (pend && d.tipo === 'R') msg = `Receita a receber registrada: ${dinheiro(d.valor)}${f.de_quem.value.trim() ? ' de ' + f.de_quem.value.trim() : ''}. Confirme quando cair.`;
    });
    aviso(msg);
  });
}
function lerItens(f) {
  return [...f.querySelectorAll('.item-serv')].map(row => ({ descricao: row.querySelector('[name=item_desc]').value.trim(), valor: r2(num(row.querySelector('[name=item_valor]').value)) })).filter(x => x.descricao || x.valor);
}
/* itens de serviço e reembolso de um lançamento */
function salvarExtrasLancamento(lid, d, rAnt) {
  DB.exec('DELETE FROM itens_servico WHERE lancamento_id=?', [lid]);
  if (d.bem_id) d.itens.forEach(it => DB.exec('INSERT INTO itens_servico(lancamento_id, descricao, valor) VALUES (?,?,?)', [lid, it.descricao || 'Item', it.valor]));
  if (rAnt && rAnt.status === 'recebido') return;
  if (d.reemb.on) {
    const v = d.reemb.valor;
    if (rAnt) DB.exec('UPDATE reembolsos SET pessoa=?, valor=? WHERE id=?', [d.reemb.pessoa, r2(v), rAnt.id]);
    else DB.exec("INSERT INTO reembolsos(lancamento_id, pessoa, valor, status) VALUES (?,?,?, 'pendente')", [lid, d.reemb.pessoa, r2(v)]);
  } else if (rAnt) DB.exec('DELETE FROM reembolsos WHERE id=?', [rAnt.id]);
}

/* lançamento importado: valor e data editáveis quando é uma compra única; parcelado mantém o que veio do banco */
function abrirLancamentoImportado(l) {
  const unico = l.parcelas <= 1;
  const parcs = unico ? [] : DB.todos("SELECT id, numero, total_parcelas, valor, fatura, data FROM parcelas WHERE lancamento_id=? AND descricao NOT LIKE 'IOF/taxas%' ORDER BY numero", [l.id]);
  const r = DB.um('SELECT * FROM reembolsos WHERE lancamento_id=? ORDER BY id LIMIT 1', [l.id]);
  const itens = DB.todos('SELECT * FROM itens_servico WHERE lancamento_id=? ORDER BY id', [l.id]);
  const corpo = `<div class="alert alert-secondary py-2 small"><i class="bi bi-file-earmark-arrow-down me-1"></i>Lançamento importado de arquivo${unico ? '' : ' (compra parcelada: valor e data vêm do banco)'}.</div>
    <input type="hidden" name="tipo" value="${l.tipo}"><input type="hidden" name="forma" value="${l.forma}">
    <div class="row g-3">
      <div class="col-12"><label class="form-label">Descrição</label><input class="form-control" name="descricao" required maxlength="120" value="${esc(l.descricao)}"></div>
      <div class="col-6"><label class="form-label">Valor</label>${unico ? campoM('dinheiro', 'valor', l.valor) : `<input class="form-control" value="${esc(fmtMasc('dinheiro', l.valor))}" disabled>`}</div>
      <div class="col-6"><label class="form-label">Data</label><input class="form-control" name="data" type="date" value="${l.data}" ${unico ? '' : 'disabled'}></div>
      <div class="col-12 f-cat"><label class="form-label">Categoria</label><select class="form-select" name="categoria_id">${categorias(l.categoria_id).map(c => `<option value="${c.id}" ${c.id == l.categoria_id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></div>
      ${l.tipo === 'D' ? camposBem(l) + camposParaQuem(l) + camposReembolso(r) : ''}
      <div class="col-12"><label class="form-label">Observação</label><input class="form-control" name="observacao" maxlength="200" value="${esc(l.observacao || '')}"></div>
      ${parcs.length > 1 ? `<div class="col-12"><div class="painel p-3"><div class="fw-semibold mb-1"><i class="bi bi-list-ol me-1"></i>Valor de cada parcela</div>
        <div class="mini mb-2">O banco às vezes arredonda os centavos de forma diferente em cada parcela. Se não bater com a fatura, corrija aqui.</div>
        <div class="grade-parc">${parcs.map(p => `<label class="parc-ed"><span>${p.numero}/${p.total_parcelas} · ${p.fatura ? rotMes(p.fatura) : rotData(p.data)}</span>${campoM('dinheiro', 'parc_' + p.id, p.valor)}</label>`).join('')}</div>
        <div class="mini mt-2" id="somaParc"></div></div></div>` : ''}
    </div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i> Excluir</button>${botoesPadrao('Salvar')}`;
  abrirJanela('Editar lançamento importado', corpo, rodape, f => {
    if (l.tipo === 'D') {
      $('#itensServ').innerHTML = itens.map(linhaItem).join('');
      $('#btnAddItem').onclick = () => { $('#itensServ').insertAdjacentHTML('beforeend', linhaItem()); at(); };
      $('#itensServ').addEventListener('click', e => { const b = e.target.closest('.rem-item'); if (b) { b.closest('.item-serv').remove(); at(); } });
    }
    const at = () => {
      if (l.tipo !== 'D') return;
      const show = (sel, on) => f.querySelectorAll(sel).forEach(e => e.classList.toggle('d-none', !on));
      const b = f.bem_id.value ? bem(Number(f.bem_id.value)) : null;
      const catNome = todasCategorias().find(c => c.id == f.categoria_id.value)?.nome || '';
      const modoTg = b ? b.tipo + (b.uso === 'Em construção' ? '-obra' : '') : catNome === 'Impostos e taxas' ? 'imposto' : '';
      if (f.tipo_gasto.dataset.modo !== modoTg) {
        const lista = modoTg === 'imposto' ? IMPOSTOS_GOVERNO : b ? tiposGastoDoBem(b) : [];
        const atualTg = f.tipo_gasto.value || f.tipo_gasto.dataset.atual;
        f.tipo_gasto.innerHTML = '<option value="">— escolha —</option>' + lista.map(x => `<option ${x === atualTg ? 'selected' : ''}>${esc(x)}</option>`).join('');
        f.tipo_gasto.dataset.modo = modoTg;
      }
      if (b) { const id = catId(catDoBem(b, f.tipo_gasto.value)); if (id) f.categoria_id.value = id; }
      show('.f-cat', !b);
      show('.f-tg', !!modoTg); show('.f-km', b && b.tipo === 'veiculo'); show('.f-litros', b && b.tipo === 'veiculo' && f.tipo_gasto.value === 'Combustível'); show('.f-pneu', b && b.tipo === 'veiculo' && f.tipo_gasto.value === 'Pneu');
      show('.f-itens', mostraItens(f, b)); show('.f-reemb', f.com_reemb.checked);
      if (f.com_reemb.checked && !f.reemb_valor.disabled && !f.reemb_valor.value) setM(f.reemb_valor, unico ? num(f.valor.value) : l.valor);
      const its = lerItens(f), soma = r2(its.reduce((a, x) => a + x.valor, 0));
      $('#somaItens').innerHTML = its.length ? `Soma dos itens: <b>${dinheiro(soma)}</b>` : '';
    };
    aoMudar(at); at();
    $('#btnExcluir').onclick = async () => {
      if (!confirm('Excluir este lançamento importado (e as parcelas futuras criadas para ele)?')) return;
      await DB.transacao(() => excluirLancamentoBD(l.id));
      fecharJanela(); aviso('Lançamento excluído.'); render();
    };
  }, async f => {
    const desc = f.descricao.value.trim(); if (!desc) { $('#erro').textContent = 'Informe a descrição.'; return false; }
    const cat = Number(f.categoria_id.value) || null;
    const valor = unico ? r2(num(f.valor.value)) : l.valor, data = unico ? (f.data.value || l.data) : l.data;
    if (unico && !(valor > 0)) { $('#erro').textContent = 'Informe o valor.'; return false; }
    const ex = l.tipo === 'D' ? lerExtras(f, valor) : { bem_id: null, tipo_gasto: null, km: null, litros: null, para_quem: null, comb_tipo: null, tanque_cheio: null, pneu_pos: null, pneu_vida_km: null, itens: [], reemb: { on: false } };
    if (ex.reemb.on && !ex.reemb.pessoa) { $('#erro').textContent = 'Informe quem vai reembolsar.'; return false; }
    if (ex.reemb.on && !(ex.reemb.valor > 0)) { $('#erro').textContent = 'Informe o valor a receber.'; return false; }
    await DB.transacao(() => {
      DB.exec('UPDATE lancamentos SET descricao=?, categoria_id=?, observacao=?, valor=?, data=?, bem_id=?, tipo_gasto=?, km=?, litros=?, para_quem=?, comb_tipo=?, tanque_cheio=?, pneu_pos=?, pneu_vida_km=? WHERE id=?', [desc, cat, f.observacao.value.trim() || null, valor, data, ex.bem_id, ex.tipo_gasto, ex.km, ex.litros, ex.para_quem, ex.comb_tipo, ex.tanque_cheio, ex.pneu_pos, ex.pneu_vida_km, l.id]);
      DB.exec("UPDATE parcelas SET categoria_id=? WHERE lancamento_id=? AND descricao NOT LIKE 'IOF/taxas%'", [cat, l.id]);
      if (unico) DB.exec('UPDATE parcelas SET valor=?, data=?, descricao=? WHERE lancamento_id=?', [valor, data, desc, l.id]);
      else if (parcs.length > 1) { let dif = 0; for (const p of parcs) { const v = r2(num(f['parc_' + p.id].value)); if (v > 0 && Math.abs(v - p.valor) >= 0.005) { DB.exec('UPDATE parcelas SET valor=? WHERE id=?', [v, p.id]); dif += v - p.valor; } } if (dif) DB.exec('UPDATE lancamentos SET valor=? WHERE id=?', [r2(l.valor + dif), l.id]); }
      salvarExtrasLancamento(l.id, { ...ex, valor, iof_pct: 0, taxa_fixa: 0 }, r);
    });
    aviso('Lançamento atualizado.');
  });
}

/* campos extras (patrimônio, serviços, reembolso) lidos do formulário */
function lerExtras(f, valor) {
  const bemId = f.bem_id && f.bem_id.value ? Number(f.bem_id.value) : null;
  const b = bemId ? bem(bemId) : null;
  const tg = f.tipo_gasto && !f.tipo_gasto.closest('.d-none') ? (f.tipo_gasto.value || null) : null;
  return {
    bem_id: bemId, tipo_gasto: tg,
    km: b && b.tipo === 'veiculo' && f.km.value ? int(f.km.value) : null,
    litros: b && b.tipo === 'veiculo' && tg === 'Combustível' && f.litros.value ? num(f.litros.value) : null,
    comb_tipo: b && b.tipo === 'veiculo' && tg === 'Combustível' ? f.comb_tipo.value : null,
    tanque_cheio: b && b.tipo === 'veiculo' && tg === 'Combustível' ? (f.tanque_cheio.checked ? 1 : 0) : null,
    pneu_pos: b && b.tipo === 'veiculo' && tg === 'Pneu' ? f.pneu_pos.value : null,
    pneu_vida_km: b && b.tipo === 'veiculo' && tg === 'Pneu' && f.pneu_vida_km.value ? int(f.pneu_vida_km.value) : null,
    itens: bemId ? lerItens(f) : [],
    para_quem: f.para_quem && !ehEu(f.para_quem.value) ? f.para_quem.value.trim() : null,
    reemb: { on: !!(f.com_reemb && f.com_reemb.checked && !f.com_reemb.disabled), pessoa: (f.reemb_pessoa?.value || '').replace('__nova', '').trim(), valor: r2(num(f.reemb_valor?.value)) }
  };
}
function lerLancamento(f) {
  const tipo = f.elements.tipo.value, forma = f.forma.value;
  const ehCartao = FORMAS_CARTAO.includes(forma);
  const parc = tipo === 'D' && FORMAS_PARCELAVEIS.includes(forma);
  const valor = r2(num(f.valor.value));
  const ex = tipo === 'D' ? lerExtras(f, valor) : { bem_id: null, tipo_gasto: null, km: null, litros: null, para_quem: null, comb_tipo: null, tanque_cheio: null, pneu_pos: null, pneu_vida_km: null, itens: [], reemb: { on: false } };
  return {
    tipo, forma, descricao: f.descricao.value.trim() || (f.categoria_id.options[f.categoria_id.selectedIndex]?.textContent || '').trim(), valor, data: f.data.value || HOJE,
    categoria_id: f.categoria_id.value ? Number(f.categoria_id.value) : null,
    conta_id: !ehCartao && f.conta_id.value ? Number(f.conta_id.value) : null,
    cartao_id: ehCartao && f.cartao_id.value ? Number(f.cartao_id.value) : null,
    parcelas: parc ? Math.max(1, int(f.parcelas.value)) : 1,
    juros_mes: parc ? Math.max(0, num(f.juros_mes.value)) : 0,
    primeira_parcela: parc && forma === 'pix_parcelado' ? (f.primeira_parcela.value || addMData(f.data.value || HOJE, 1)) : null,
    observacao: f.observacao.value.trim() || null,
    ...(tipo === 'D' ? lerTaxa(f) : { moeda: null, valor_moeda: null, cotacao: null, iof_pct: 0, taxa_fixa: 0 }),
    ...ex,
    partes: f.dividir && f.dividir.checked && tipo === 'D' ? lerPartes(f).map(({ el, ...p }) => p) : null
  };
}
function validarLancamento(d) {
  if (!d.descricao) return 'Informe a descrição.';
  if (!(d.valor > 0)) return 'Informe um valor maior que zero.';
  if (FORMAS_CARTAO.includes(d.forma) && !d.cartao_id && !d.partes) return 'Escolha o cartão.';
  if (d.forma === 'beneficio' && !d.conta_id && !d.partes) return 'Escolha o cartão benefício (cadastre em Contas, tipo “Cartão benefício”).';
  if (!d.partes && d.forma === 'credito_parcelado' && d.parcelas < 2) return 'Crédito parcelado precisa de 2 parcelas ou mais.';
  if (!d.partes && d.forma === 'pix_parcelado' && d.parcelas < 2) return 'Pix parcelado precisa de 2 parcelas ou mais.';
  if (d.partes) {
    if (d.partes.length < 2) return 'Para dividir, use pelo menos duas formas de pagamento.';
    for (const p of d.partes) {
      if (!(p.valor > 0)) return 'Informe o valor de cada forma (ou remova a que não usar).';
      if (FORMAS_CARTAO.includes(p.forma) && !p.cartao_id) return 'Escolha o cartão em cada parte paga no crédito.';
      if (p.forma === 'beneficio' && !p.conta_id) return 'Escolha o cartão benefício.';
      if (['credito_parcelado', 'pix_parcelado'].includes(p.forma) && p.parcelas < 2) return 'Parte parcelada precisa de 2 parcelas ou mais.';
    }
    const soma = r2(d.partes.reduce((a, p) => a + p.valor, 0));
    if (Math.abs(soma - d.valor) > 0.004) return `A soma das formas (${dinheiro(soma)}) precisa ser igual ao valor total (${dinheiro(d.valor)}). Use “Completar com o que falta”.`;
  }
  if (d.reemb.on && !d.reemb.pessoa) return 'Informe quem vai reembolsar.';
  if (d.reemb.on && !(d.reemb.valor > 0)) return 'Informe o valor a receber (ou desligue o reembolso).';
  if (d.reemb.on && d.reemb.valor > d.valor + encargoDe(d) + 0.004) return 'O reembolso não pode ser maior que o gasto.';
  return '';
}
function parcelasDe(d) { return dividir(d.valor, d.parcelas, d.juros_mes / 100); }
function previaLancamento(d) {
  if (!(d.valor > 0)) return '<span class="mini">Preencha o valor para ver o resumo.</span>';
  const ps = parcelasDe(d), total = r2(ps.reduce((a, b) => a + b, 0)), juros = r2(total - d.valor), enc = encargoDe(d);
  let onde = '';
  if (FORMAS_CARTAO.includes(d.forma) && d.cartao_id) {
    const c = cartao(d.cartao_id), k = faturaDaCompra(c, d.data);
    onde = `${ps.length > 1 ? '1ª parcela' : 'Entra'} na fatura de <b>${rotMes(k)}</b>, que fecha em ${rotData(fechamento(c, k))} e vence em <b>${rotData(vencimento(c, k))}</b>.`;
    if (ps.length > 1) onde += ` Última na fatura de ${rotMes(addM(k, ps.length - 1))}.`;
  } else if (d.forma === 'pix_parcelado') {
    onde = `Parcelas debitadas da conta de ${rotData(d.primeira_parcela)} até ${rotData(addMData(d.primeira_parcela, ps.length - 1))}.`;
  } else if (d.forma === 'beneficio') onde = d.tipo === 'R' ? 'Entra no saldo do cartão benefício.' : 'Sai do saldo do cartão benefício.';
  else onde = d.tipo === 'R' ? 'Entra na conta na data informada.' : 'Sai da conta na data informada.';
  const parc = ps.length > 1 ? `<b>${ps.length}x de ${dinheiro(ps[0])}</b>${ps[ps.length - 1] !== ps[0] ? ` (última ${dinheiro(ps[ps.length - 1])})` : ''} · total ${dinheiro(total)}${juros > 0 ? ` · juros <span class="neg">${dinheiro(juros)}</span>` : ' · sem juros'}<br>` : '';
  const taxa = enc > 0 ? `${d.moeda && d.valor_moeda ? `${fmtMasc('moeda', d.valor_moeda, PREFIXO_MOEDA[d.moeda] || d.moeda)} × ${fmtMasc('cot', d.cotacao || 0)} = ${dinheiro(d.valor)} · ` : ''}IOF/taxas <span class="neg">${dinheiro(enc)}</span> (linha separada) · <b>custo total ${dinheiro(total + enc)}</b><br>` : '';
  let extra = '';
  if (d.partes) return `<b>Pagamento dividido</b> em ${d.partes.length} formas: ${d.partes.map(p => `${dinheiro(p.valor)} ${esc(rotParte(p))}`).join(' + ')}` + (d.para_quem ? `<br><i class="bi bi-person"></i> Gasto de <b>${esc(d.para_quem)}</b>` : '') + (d.reemb && d.reemb.on && d.reemb.pessoa ? `<br><i class="bi bi-arrow-return-left"></i> ${esc(d.reemb.pessoa)} vai te reembolsar <b class="pos">${dinheiro(d.reemb.valor)}</b>` : '');
  if (d.para_quem) extra += `<br><i class="bi bi-person"></i> Gasto de <b>${esc(d.para_quem)}</b> (fica separado dos seus gastos)`;
  if (d.reemb && d.reemb.on && d.reemb.pessoa) { const rv = d.reemb.valor; extra += `<br><i class="bi bi-arrow-return-left"></i> ${esc(d.reemb.pessoa)} vai te reembolsar <b class="pos">${dinheiro(rv)}</b> · seu custo real: <b>${dinheiro(Math.max(0, total + enc - rv))}</b>`; }
  if (d.litros > 0) extra += `<br><i class="bi bi-fuel-pump"></i> ${fmtMasc('lt', d.litros)} · ${dinheiro(d.valor / d.litros)} por litro`;
  return parc + taxa + onde + extra;
}
function gerarParcelas(lid, d) {
  const ps = parcelasDe(d), n = ps.length, enc = d.tipo === 'D' ? encargoDe(d) : 0;
  const sql = 'INSERT INTO parcelas(lancamento_id,tipo,descricao,numero,total_parcelas,valor,categoria_id,origem,conta_id,cartao_id,fatura,data) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)';
  const desc = i => d.descricao + (n > 1 ? ` (${i + 1}/${n})` : '');
  const catTaxa = catId('Taxas e IOF'), descTaxa = 'IOF/taxas – ' + d.descricao;
  if (FORMAS_CARTAO.includes(d.forma)) {
    const c = cartao(d.cartao_id), k0 = faturaDaCompra(c, d.data);
    ps.forEach((v, i) => DB.exec(sql, [lid, d.tipo, desc(i), i + 1, n, v, d.categoria_id, 'cartao', null, c.id, addM(k0, i), d.data]));
    if (enc > 0) DB.exec(sql, [lid, 'D', descTaxa, 1, 1, enc, catTaxa, 'cartao', null, c.id, k0, d.data]);
  } else if (d.forma === 'pix_parcelado') {
    ps.forEach((v, i) => DB.exec(sql, [lid, d.tipo, desc(i), i + 1, n, v, d.categoria_id, 'conta', d.conta_id, null, null, addMData(d.primeira_parcela, i)]));
    if (enc > 0) DB.exec(sql, [lid, 'D', descTaxa, 1, 1, enc, catTaxa, 'conta', d.conta_id, null, null, d.data]);
  } else {
    DB.exec(sql, [lid, d.tipo, d.descricao, 1, 1, d.valor, d.categoria_id, 'conta', d.conta_id, null, null, d.data]);
    if (enc > 0) DB.exec(sql, [lid, 'D', descTaxa, 1, 1, enc, catTaxa, 'conta', d.conta_id, null, null, d.data]);
  }
}

/* ============================================================
   CARTÕES E FATURAS
   ============================================================ */
/* próximas faturas: o que vence em cada mês, cartão por cartão (inclui fatura atrasada) */
function proximasFaturas(nMeses) {
  const cs = cartoesVivos(), M0 = HOJE.slice(0, 7), meses = [];
  // atrasadas (venceram e não foram pagas) entram no topo
  const atras = [];
  cs.forEach(c => { for (let i = 1; i <= 3; i++) { const k = faturaQueVenceEm(c, addM(M0, -i)), f = infoFatura(c, k); if (['vencida', 'parcial'].includes(f.status) && f.resta > 0.004 && HOJE > f.vence) atras.push({ c, k, f }); } });
  for (let i = 0; i < nMeses; i++) {
    const M = addM(M0, i), itens = cs.map(c => { const k = faturaQueVenceEm(c, M); return { c, k, f: infoFatura(c, k) }; }).filter(x => x.f.total > 0.004 || x.f.resta > 0.004);
    meses.push({ M, itens, total: r2(itens.reduce((a, x) => a + Math.max(0, x.f.resta), 0)) });
  }
  return { atras, meses };
}
function blocoProximasFaturas(nMeses = 6, compacto = false) {
  const { atras, meses } = proximasFaturas(nMeses);
  if (!cartoesVivos().length) return '';
  const linha = x => `<button type="button" class="pf-item" data-acao="abrirFatura" data-id="${x.c.id}" data-k="${x.k}" style="--pc:${x.c.cor || '#5b2bb5'}">
      <span class="pf-cor"></span><span class="pf-nome">${esc(x.c.nome)}<small>vence ${rotData(x.f.vence).slice(0, 5)} · <span class="pf-st st-${x.f.status === 'vazia' ? 'aberta' : x.f.status}">${ROT_STATUS[x.f.status === 'vazia' ? 'aberta' : x.f.status]}</span></small></span>
      <b class="${x.f.status === 'paga' ? 'pos' : ''}">${dinheiro(x.f.status === 'paga' ? x.f.total : x.f.resta)}</b></button>`;
  const maxT = Math.max(1, ...meses.map(m => m.total));
  return `<section class="painel mb-3"><div class="d-flex justify-content-between align-items-center mb-3"><h2 class="mb-0"><i class="bi bi-calendar3-range"></i>Próximas faturas</h2>
    <span class="mini">${dinheiro(r2(meses.reduce((a, m) => a + m.total, 0) + atras.reduce((a, x) => a + x.f.resta, 0)))} em ${nMeses} meses</span></div>
    ${atras.length ? `<div class="pf-atras mb-3"><div class="pf-mes-t justify-content-start"><i class="bi bi-exclamation-triangle-fill"></i> Atrasadas</div>${atras.map(linha).join('')}</div>` : ''}
    <div class="pf-grade ${compacto ? 'compacto' : ''}">${meses.map((m, i) => `<div class="pf-mes ${i === 0 ? 'atual' : ''}">
      <div class="pf-mes-t"><span>${rotMes(m.M)}${i === 0 ? ' <small>este mês</small>' : ''}</span><b>${dinheiro(m.total)}</b></div>
      <div class="pf-barra"><span style="width:${(m.total / maxT * 100).toFixed(1)}%;--bc:${corEscala(m.total / maxT)}"></span></div>
      ${m.itens.length ? m.itens.map(linha).join('') : '<div class="mini py-1">Nenhuma fatura.</div>'}</div>`).join('')}</div></section>`;
}
function telaCartoes() {
  const cs = cartoes(V.cartao);
  if (!cs.length) return `<div class="painel vazio"><i class="bi bi-credit-card-2-front"></i>
    <h2 class="h5 text-body-emphasis">Nenhum cartão cadastrado</h2><p>Cadastre o cartão com limite, dia de fechamento e dia de vencimento para calcular as faturas.</p>
    <button class="btn btn-dark" data-acao="novoCartao"><i class="bi bi-plus-lg me-1"></i>Cadastrar cartão</button></div>`;
  if (!V.cartao || !cs.some(c => c.id === V.cartao)) { V.cartao = cs[0].id; V.fatura = null; }
  const c = cs.find(x => x.id === V.cartao);
  if (!V.fatura) V.fatura = faturaDaCompra(c, HOJE);
  const f = infoFatura(c, V.fatura);
  const itens = DB.todos(`SELECT p.*, cg.nome cat_nome, l.forma FROM parcelas p LEFT JOIN categorias cg ON cg.id=p.categoria_id LEFT JOIN lancamentos l ON l.id=p.lancamento_id WHERE p.origem='cartao' AND p.cartao_id=? AND p.fatura=? ORDER BY p.data, p.id`, [c.id, f.k]);
  const renegs = DB.todos('SELECT * FROM renegociacoes WHERE cartao_id=? ORDER BY data DESC, id DESC', [c.id]);
  const usado = usadoCartao(c), pctUso = c.limite > 0 ? Math.min(100, usado / c.limite * 100) : 0;
  const podeAgir = f.resta > 0.004 && !['renegociada', 'rotativo'].includes(f.status);
  const nomeConta = id => id ? (conta(id)?.nome || 'conta') : 'sem conta';

  return `
  <div class="d-flex justify-content-between align-items-center mb-2">
    <h1 class="h4 fw-bold mb-0">Cartões de crédito</h1>
    <button class="btn btn-dark btn-sm" data-acao="novoCartao"><i class="bi bi-plus-lg me-1"></i>Novo cartão</button>
  </div>
  <div class="faixa-cartoes mb-3">
    ${cs.map(x => { const u = usadoCartao(x), disp = r2(x.limite - u), pct = x.limite > 0 ? Math.min(100, Math.max(0, u / x.limite * 100)) : 0; return `<div class="cc ${x.id === c.id ? 'sel' : ''} ${x.ativo ? '' : 'arq'} ${corClara(x.cor) ? 'clara' : ''}" style="--cor:${esc(x.cor)}" data-acao="selCartao" data-id="${x.id}" tabindex="0" role="button" aria-label="Cartão ${esc(x.nome)}">
      <div class="cc-brilho"></div>
      <div class="d-flex align-items-center gap-2 cc-topo">${x.banco ? seloBanco(x.banco, 28) : '<span class="cc-sem-banco"><i class="bi bi-credit-card-2-front"></i></span>'}<b class="cc-nome" title="${esc(x.nome)}">${esc(x.nome)}</b>${x.ativo ? '' : '<span class="cc-tag">arquivado</span>'}</div>
      <div class="d-flex align-items-center gap-2"><div class="chip"></div><i class="bi bi-wifi cc-nfc"></i><span class="cc-datas">Fecha ${x.dia_fechamento}<br>Vence ${x.dia_vencimento}</span><span class="cc-band-box ms-auto">${logoBandeira(x.bandeira, 18)}</span></div>
      <div class="num">•••• •••• •••• ${esc(x.final4 || '••••')}</div>
      <div><div class="d-flex justify-content-between align-items-end cc-rodape"><span><small>${disp < 0 ? 'Estourado' : 'Disponível'}</small><b>${disp < 0 ? '− ' + dinheiro(-disp) : dinheiro(disp)}</b></span><span class="text-end"><small>Limite</small><b>${dinheiro(x.limite)}</b></span></div>
        <div class="cc-uso"><span style="width:${pct.toFixed(1)}%;--bc:${disp < 0 ? '#ff6b6b' : corEscala(pct / 100)}" class="${pct > 85 ? 'alto' : ''}"></span></div></div>
    </div>`; }).join('')}
  </div>
  ${cs.length > 1 ? `<div class="cc-pontos">${cs.map(x => `<button type="button" class="${x.id === c.id ? 'ativo' : ''}" data-acao="selCartao" data-id="${x.id}" aria-label="${esc(x.nome)}"></button>`).join('')}</div>` : ''}
  ${blocoProximasFaturas(6)}

  <div class="row g-3">
    <div class="col-lg-8">
      <section class="painel">
        <div class="d-flex align-items-center justify-content-between gap-2 mb-2">
          <button class="btn btn-outline-secondary btn-sm" data-acao="faturaAnterior" aria-label="Fatura anterior"><i class="bi bi-chevron-left"></i></button>
          <div class="text-center"><div class="fw-bold">Fatura de ${rotMesLongo(f.k)}</div>
            <div class="mini">Fecha ${rotData(f.fecha)} · Vence ${rotData(f.vence)}</div></div>
          <button class="btn btn-outline-secondary btn-sm" data-acao="faturaProxima" aria-label="Próxima fatura"><i class="bi bi-chevron-right"></i></button>
        </div>
        <div class="text-center mb-3">${selo(f.status)}</div>
        <div class="row g-2 text-center mb-3">
          <div class="col-4"><div class="kpi"><span>Total</span><b>${dinheiro(f.total)}</b></div></div>
          <div class="col-4"><div class="kpi"><span>Pago</span><b class="pos">${dinheiro(f.pago)}</b></div></div>
          <div class="col-4"><div class="kpi"><span>Em aberto</span><b class="${f.resta > 0.004 ? 'neg' : ''}">${dinheiro(Math.max(0, f.resta))}</b></div></div>
        </div>
        <div class="d-flex flex-wrap gap-2 mb-3">
          <button class="btn btn-success" data-acao="pagarFatura" ${podeAgir ? '' : 'disabled'}><i class="bi bi-check2-circle me-1"></i>Pagar</button>
          <button class="btn btn-outline-primary" data-acao="renegociarFatura" ${podeAgir ? '' : 'disabled'}><i class="bi bi-arrow-repeat me-1"></i>Renegociar / parcelar fatura</button>
          <button class="btn btn-outline-danger" data-acao="rotativoFatura" ${podeAgir ? '' : 'disabled'}><i class="bi bi-hourglass-split me-1"></i>Saldo para o rotativo</button>
          <button class="btn btn-outline-dark" data-acao="importarFatura"><i class="bi bi-file-earmark-arrow-up me-1"></i>Importar fatura do banco</button>
        </div>
        <h2 class="mt-2">Lançamentos da fatura</h2>
        ${itens.length ? itens.map(p => `<div class="linha clicavel" data-acao="${p.lancamento_id ? 'editarLancamento' : ''}" data-id="${p.lancamento_id || ''}">
          <div class="ic"><i class="bi ${iconeForma(p)}"></i></div>
          <div class="meio"><div class="t">${esc(p.descricao)}</div><div class="mini">${rotData(p.data)} · ${esc(p.cat_nome || 'Sem categoria')}</div></div>
          <div class="valor ${p.tipo === 'R' ? 'pos' : ''}">${p.tipo === 'R' ? '−' : ''}${dinheiro(p.valor)}</div></div>`).join('') : '<p class="mini vazio-p">Nenhum lançamento nesta fatura.</p>'}
        ${f.pags.length ? `<h2 class="mt-3">Pagamentos e acertos</h2>${f.pags.map(p => `<div class="linha">
          <div class="ic"><i class="bi ${p.tipo === 'pagamento' ? 'bi-check2-circle' : 'bi-arrow-repeat'}"></i></div>
          <div class="meio"><div class="t">${p.tipo === 'pagamento' ? 'Pagamento' : p.tipo === 'renegociacao' ? 'Saldo renegociado' : 'Saldo enviado ao rotativo'}</div>
            <div class="mini">${rotData(p.data)}${p.tipo === 'pagamento' ? ' · ' + esc(nomeConta(p.conta_id)) : ''}</div></div>
          <div class="valor pos">${dinheiro(p.valor)}</div>
          ${p.tipo === 'pagamento' && !p.renegociacao_id ? `<button class="btn btn-sm btn-outline-secondary" data-acao="editarPagamento" data-id="${p.id}" aria-label="Editar pagamento"><i class="bi bi-pencil"></i></button>` : ''}</div>`).join('')}` : ''}
      </section>
    </div>
    <div class="col-lg-4">
      <section class="painel mb-3">
        <h2>${esc(c.nome)}</h2>
        ${(() => { const disp = r2(c.limite - usado), estourou = disp < 0, pctReal = c.limite > 0 ? usado / c.limite * 100 : 0; return `<div class="limite-box ${estourou ? 'estourado' : ''}" style="--bc:${estourou ? '#e03131' : corEscala(pctUso / 100)}">
          <div class="d-flex justify-content-between align-items-end gap-2"><div><small>${estourou ? 'Limite estourado' : 'Limite disponível'}</small><b class="${estourou ? 'neg' : 'pos'}">${estourou ? '− ' + dinheiro(-disp) : dinheiro(disp)}</b></div>
            <span class="limite-pct">${pctReal.toFixed(0)}% usado</span></div>
          <div class="limite-trilho" role="progressbar" aria-valuenow="${pctUso.toFixed(0)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pctUso.toFixed(1)}%"></span></div>
          <div class="d-flex justify-content-between mini"><span>Usado ${dinheiro(usado)}</span><span>Limite ${dinheiro(c.limite)}</span></div></div>`; })()}
        <div class="mini mb-2">Inclui parcelas futuras. Melhor dia de compra: <b>dia ${c.dia_fechamento}</b>.</div>
        ${(() => { const st = situacaoCartao(c); return `<div class="mini-lista mb-3"><div><span><i class="bi bi-receipt"></i> A pagar (faturas)</span><b class="${st.emAberto > 0 ? 'neg' : ''}">${dinheiro(st.emAberto)}</b></div><div><span><i class="bi bi-calendar3"></i> Parcelas futuras</span><b>${dinheiro(st.futuro)}</b></div></div>`; })()}
        ${c.ativo ? `<button class="btn btn-outline-secondary btn-sm" data-acao="editarCartao" data-id="${c.id}"><i class="bi bi-pencil me-1"></i>Editar cartão</button>`
          : `<div class="alert alert-secondary py-2 small mb-2"><i class="bi bi-archive me-1"></i>Cartão arquivado.</div><button class="btn btn-outline-success btn-sm" data-acao="reativar" data-id="cartoes:${c.id}"><i class="bi bi-arrow-counterclockwise"></i>Reativar</button>`}
      </section>
      <section class="painel">
        <h2>Renegociações deste cartão</h2>
        ${renegs.length ? renegs.map(r => `<div class="linha">
          <div class="meio"><div class="t">${r.tipo === 'rotativo' ? 'Rotativo' : 'Parcelamento'} da fatura ${rotMes(r.fatura)}</div>
          <div class="mini">${r.tipo === 'rotativo' ? `Saldo ${dinheiro(r.saldo)} → ${dinheiro(r.valor_parcela)} na fatura ${rotMes(r.primeira)}` :
            `${r.entrada > 0 ? 'Entrada ' + dinheiro(r.entrada) + ' + ' : ''}${r.parcelas}x ${dinheiro(r.valor_parcela)} · ${fmtMasc('pct', r.juros_mes)} a.m. · ${r.destino === 'cartao' ? 'nas faturas' : 'na conta'}`}
          <br>Custo total ${dinheiro(r2(r.entrada + r.valor_parcela * r.parcelas))} (saldo era ${dinheiro(r.saldo)})</div></div>
          <button class="btn btn-sm btn-outline-danger" data-acao="desfazerReneg" data-id="${r.id}" title="Desfazer">Desfazer</button></div>`).join('') : '<p class="mini mb-0 vazio-p">Nenhuma renegociação.</p>'}
      </section>
    </div>
  </div>`;
}

const CORES_CARTAO = ['#1f3a93', '#2563eb', '#0e8a9a', '#14b8a6', '#0a7d4f', '#22c55e', '#84cc16', '#facc15', '#f59e0b', '#e67e22', '#c2362b', '#e11d48', '#b0306a', '#ec4899', '#5b2bb5', '#8b5cf6', '#8a6d1b', '#c9a227', '#9ca3af', '#5d6670', '#101418'];
const corClara = hex => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || ''); if (!m) return false; const [r, g, b] = m.slice(1).map(x => parseInt(x, 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6; };
function abrirCartao(id) {
  const c = id ? cartao(id) : { nome: '', banco: '', bandeira: 'Mastercard', final4: '', limite: '', dia_fechamento: 1, dia_vencimento: 10, cor: '#1f3a93' };
  const cores = CORES_CARTAO;
  const corPropria = c.cor && !cores.includes(c.cor);
  const corpo = `<div class="row g-3">
    <div class="col-12"><label class="form-label">Nome / apelido do cartão</label><input class="form-control" name="nome" required maxlength="40" value="${esc(c.nome)}" placeholder="Ex.: Cartão do banco X"></div>
    ${campoOutro('banco', 'Banco emissor', [['Meus bancos', meusBancos()], ['Outros', todosBancos().filter(b => !meusBancos().includes(b))]], c.banco, { vazio: '— nenhum —', rotCampo: 'Nome do banco' })}
    ${campoOutro('bandeira', 'Bandeira', [[null, todasBandeiras()]], c.bandeira, { col: 'col-6', rotOutro: 'Outra (digitar)', rotCampo: 'Nome da bandeira', ph: 'Ex.: Diners' }).split('<!--outro-->')[0]}
    <div class="col-6"><label class="form-label">4 últimos dígitos</label>${campoM('dig', 'final4', c.final4 || '', 'maxlength="4" placeholder="1234"')}</div>
    ${campoOutro('bandeira', 'Bandeira', [[null, todasBandeiras()]], c.bandeira, { col: 'col-6', rotOutro: 'Outra (digitar)', rotCampo: 'Nome da bandeira', ph: 'Ex.: Diners' }).split('<!--outro-->')[1]}
    <div class="col-12"><label class="form-label">Limite total (R$)</label>${campoM('dinheiro', 'limite', c.limite)}</div>
    <div class="col-6"><label class="form-label">Dia do fechamento</label>${campoM('int', 'dia_fechamento', c.dia_fechamento, 'data-min="1" data-max="31" maxlength="2" required')}</div>
    <div class="col-6"><label class="form-label">Dia do vencimento</label>${campoM('int', 'dia_vencimento', c.dia_vencimento, 'data-min="1" data-max="31" maxlength="2" required')}</div>
    <div class="col-12"><label class="form-label d-block">Cor do cartão</label><div class="grade-cores">${cores.map(k => `<label class="cor-opcao" title="${k}"><input type="radio" name="cor" value="${k}" ${k === c.cor ? 'checked' : ''}><span style="background:${k}"></span></label>`).join('')}
      <label class="cor-opcao cor-livre" title="Escolher outra cor"><input type="radio" name="cor" value="${corPropria ? esc(c.cor) : '#ff7aa2'}" id="corLivreRadio" ${corPropria ? 'checked' : ''}><span style="background:${corPropria ? esc(c.cor) : 'conic-gradient(red, orange, yellow, lime, cyan, blue, magenta, red)'}"><i class="bi bi-palette"></i></span><input type="color" id="corLivre" value="${corPropria ? esc(c.cor) : '#ff7aa2'}"></label></div></div>
    <div class="col-12"><div class="alert alert-warning small mb-0 py-2"><i class="bi bi-shield-lock me-1"></i>Por segurança, não guarde o número completo nem o código de segurança (CVV). Os 4 últimos dígitos bastam para identificar o cartão.</div></div>
  </div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${id ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i> Excluir</button>' : ''}${id ? btnArquivar('cartoes', id) : ''}
    <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button><button type="submit" class="btn btn-warning fw-semibold">Salvar</button>`;
  abrirJanela(id ? 'Editar cartão' : 'Novo cartão', corpo, rodape, f => {
    const cl = $('#corLivre'); cl.addEventListener('input', () => { const r = $('#corLivreRadio'); r.value = cl.value; r.checked = true; r.nextElementSibling.style.background = cl.value; });
    if (!id) { f.nome.addEventListener('input', () => { f.nome.dataset.mexeu = '1'; }); const nomeAuto = () => { if (!f.nome.dataset.mexeu && f.banco.value) f.nome.value = 'Cartão ' + f.banco.value; }; f.banco__sel.addEventListener('change', nomeAuto); f.banco.addEventListener('input', nomeAuto); }
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      const usado = DB.valor('SELECT COUNT(*) FROM parcelas WHERE cartao_id=?', [id]);
      if (usado) return arquivar('cartoes', id);
      if (!confirm('Excluir este cartão?')) return;
      await DB.transacao(() => usado ? DB.exec('UPDATE cartoes SET ativo=0 WHERE id=?', [id]) : DB.exec('DELETE FROM cartoes WHERE id=?', [id]));
      V.cartao = null; V.fatura = null; fecharJanela(); aviso(usado ? 'Cartão arquivado.' : 'Cartão excluído.'); render();
    };
  }, async f => {
    const d = { nome: f.nome.value.trim(), banco: f.banco.value.trim() || null, bandeira: f.bandeira.value.trim(), final4: f.final4.value.replace(/\D/g, '').slice(-4), limite: r2(num(f.limite.value)), fe: int(f.dia_fechamento.value), ve: int(f.dia_vencimento.value), cor: f.elements.cor.value || '#1f3a93' };
    if (!d.nome) { $('#erro').textContent = 'Informe o nome do cartão.'; return false; }
    if (!d.bandeira) { $('#erro').textContent = 'Digite o nome da bandeira.'; f.bandeira.focus(); return false; }
    if (f.banco__sel.value === OUTRO && !d.banco) { $('#erro').textContent = 'Digite o nome do banco.'; f.banco.focus(); return false; }
    await DB.transacao(() => { if (d.banco) registrarExtra('bancos_extra', d.banco, todosBancos()); registrarExtra('bandeiras_extra', d.bandeira, todasBandeiras()); });
    if (d.fe < 1 || d.fe > 31 || d.ve < 1 || d.ve > 31) { $('#erro').textContent = 'Os dias devem estar entre 1 e 31.'; return false; }
    if (d.final4 && d.final4.length !== 4) { $('#erro').textContent = 'Os 4 últimos dígitos precisam ter exatamente 4 números (o campo é opcional).'; return false; }
    await DB.transacao(() => {
      const p = [d.nome, d.bandeira, d.final4, d.limite, d.fe, d.ve, d.cor, d.banco];
      if (id) DB.exec('UPDATE cartoes SET nome=?,bandeira=?,final4=?,limite=?,dia_fechamento=?,dia_vencimento=?,cor=?,banco=? WHERE id=?', [...p, id]);
      else V.cartao = DB.exec('INSERT INTO cartoes(nome,bandeira,final4,limite,dia_fechamento,dia_vencimento,cor,banco) VALUES (?,?,?,?,?,?,?,?)', p);
    });
    if (id && c.dia_fechamento !== d.fe) aviso('Compras já lançadas mantêm a fatura calculada quando foram salvas.');
    V.fatura = null; aviso('Cartão salvo.');
  });
}

function pagarFatura() {
  const c = cartao(V.cartao), f = infoFatura(c, V.fatura);
  const corpo = `<p class="mb-3">Fatura de <b>${rotMesLongo(f.k)}</b> · ${esc(c.nome)} · vence ${rotData(f.vence)}<br>Em aberto: <b>${dinheiro(f.resta)}</b></p>
  <div class="row g-3">
    <div class="col-6"><label class="form-label">Valor pago (R$)</label>${campoM('dinheiro', 'valor', f.resta)}</div>
    <div class="col-6"><label class="form-label">Data do pagamento</label><input class="form-control" name="data" type="date" value="${HOJE}"></div>
    <div class="col-12"><label class="form-label">Pago com a conta</label><select class="form-select" name="conta_id">${opcoesContas(contaPadrao())}</select></div>
  </div>
  <p class="mini mt-3 mb-0">Pagou menos que o total? Registre o valor pago e depois use “Saldo para o rotativo” ou “Renegociar” para o restante.</p>
  <div class="text-danger small mt-2" id="erro"></div>`;
  abrirJanela('Pagar fatura', corpo, botoesPadrao('Registrar pagamento'), null, async fm => {
    const v = r2(num(fm.valor.value));
    if (!(v > 0)) { $('#erro').textContent = 'Informe o valor pago.'; return false; }
    if (v > f.resta + 0.004 && !confirm('O valor é maior que o saldo em aberto. Registrar mesmo assim?')) return false;
    await DB.transacao(() => DB.exec('INSERT INTO pagamentos_fatura(cartao_id,fatura,valor,data,conta_id,tipo) VALUES (?,?,?,?,?,?)', [c.id, f.k, v, fm.data.value || HOJE, fm.conta_id.value ? Number(fm.conta_id.value) : null, 'pagamento']));
    aviso('Pagamento registrado.');
  });
}

function renegociarFatura() {
  const c = cartao(V.cartao), f = infoFatura(c, V.fatura);
  const atual = faturaDaCompra(c, HOJE);
  const primeiraFat = addM(f.k, 1) > atual ? addM(f.k, 1) : atual;
  const opFat = [0, 1, 2].map(i => addM(primeiraFat, i));
  const corpo = `<p class="mb-3">Fatura de <b>${rotMesLongo(f.k)}</b> · ${esc(c.nome)}<br>Saldo em aberto a renegociar: <b>${dinheiro(f.resta)}</b></p>
  <div class="row g-3">
    <div class="col-12 col-sm-6"><label class="form-label">Entrada (R$)</label>${campoM('dinheiro', 'entrada', 0)}</div>
    <div class="col-12"><label class="form-label">Entrada paga com</label><select class="form-select" name="conta_entrada">${opcoesContas(contaPadrao())}</select></div>
    <div class="col-4"><label class="form-label">Parcelas</label>${campoM('int', 'parcelas', 6, 'data-min="1" data-max="72" maxlength="2"')}</div>
    <div class="col-4"><label class="form-label">Juros % a.m.</label>${campoM('pct', 'juros', 7.99)}</div>
    <div class="col-4"><label class="form-label">IOF/tarifas R$</label>${campoM('dinheiro', 'encargos', 0)}</div>
    <div class="col-12"><label class="form-label">Como as parcelas serão cobradas</label><select class="form-select" name="destino">
      <option value="cartao">Nas próximas faturas deste cartão</option><option value="conta">Por boleto / débito em conta</option></select></div>
    <div class="col-12 d-cartao"><label class="form-label">1ª parcela na fatura de</label><select class="form-select" name="prim_fatura">${opFat.map(k => `<option value="${k}">${rotMes(k)} (vence ${rotData(vencimento(c, k))})</option>`).join('')}</select></div>
    <div class="col-6 d-conta d-none"><label class="form-label">Vencimento da 1ª</label><input class="form-control" name="prim_data" type="date" value="${vencimento(c, primeiraFat)}"></div>
    <div class="col-12 col-sm-6 d-conta d-none"><label class="form-label">Debitar da conta</label><select class="form-select" name="conta_id">${opcoesContas(contaPadrao())}</select></div>
    <div class="col-12"><label class="form-label">Observação / protocolo (opcional)</label><input class="form-control" name="observacao" maxlength="200"></div>
  </div>
  <div class="previa mt-3" id="previa"></div><div class="text-danger small mt-2" id="erro"></div>
  <p class="mini mt-2 mb-0">Use a taxa e o IOF informados pelo banco na proposta. O cálculo segue a Tabela Price (parcelas iguais).</p>`;
  const calc = fm => {
    const ent = r2(num(fm.entrada.value)), n = Math.max(1, int(fm.parcelas.value)), j = num(fm.juros.value) / 100, enc = r2(num(fm.encargos.value));
    const fin = r2(f.resta - ent + enc), ps = fin > 0 ? dividir(fin, n, j) : [];
    const total = r2(ent + ps.reduce((a, b) => a + b, 0));
    return { ent, n, j, enc, fin, ps, total, custo: r2(total - f.resta) };
  };
  abrirJanela('Renegociar fatura', corpo, botoesPadrao('Confirmar renegociação'), fm => {
    const atualizar = () => {
      const ehConta = fm.destino.value === 'conta';
      fm.querySelectorAll('.d-cartao').forEach(e => e.classList.toggle('d-none', ehConta));
      fm.querySelectorAll('.d-conta').forEach(e => e.classList.toggle('d-none', !ehConta));
      const x = calc(fm);
      $('#previa').innerHTML = x.fin <= 0 ? 'A entrada cobre todo o saldo: registre como pagamento.' :
        `Valor financiado: <b>${dinheiro(x.fin)}</b><br><b>${x.n}x de ${dinheiro(x.ps[0])}</b>${x.ps[x.n - 1] !== x.ps[0] ? ` (última ${dinheiro(x.ps[x.n - 1])})` : ''}<br>Total a pagar: <b>${dinheiro(x.total)}</b> · custo da renegociação <span class="neg">${dinheiro(x.custo)}</span>${x.j > 0 ? `<br>Taxa anual equivalente: ${((Math.pow(1 + x.j, 12) - 1) * 100).toFixed(2).replace('.', ',')}% a.a.` : ''}`;
    };
    aoMudar(atualizar); atualizar();
  }, async fm => {
    const x = calc(fm);
    if (x.ent < 0 || x.ent >= f.resta) { $('#erro').textContent = 'A entrada deve ser menor que o saldo em aberto.'; return false; }
    const dest = fm.destino.value;
    const prim = dest === 'cartao' ? fm.prim_fatura.value : (fm.prim_data.value || vencimento(c, primeiraFat));
    const contaParc = dest === 'conta' && fm.conta_id.value ? Number(fm.conta_id.value) : null;
    await DB.transacao(() => {
      const rid = DB.exec(`INSERT INTO renegociacoes(tipo,cartao_id,fatura,saldo,entrada,encargos,parcelas,juros_mes,valor_parcela,destino,conta_id,primeira,data,observacao) VALUES ('parcelamento',?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [c.id, f.k, f.resta, x.ent, x.enc, x.n, r2(x.j * 100), x.ps[0], dest, contaParc, prim, HOJE, fm.observacao.value.trim() || null]);
      if (x.ent > 0) DB.exec('INSERT INTO pagamentos_fatura(cartao_id,fatura,valor,data,conta_id,tipo,renegociacao_id) VALUES (?,?,?,?,?,?,?)', [c.id, f.k, x.ent, HOJE, fm.conta_entrada.value ? Number(fm.conta_entrada.value) : null, 'pagamento', rid]);
      DB.exec('INSERT INTO pagamentos_fatura(cartao_id,fatura,valor,data,conta_id,tipo,renegociacao_id) VALUES (?,?,?,?,?,?,?)', [c.id, f.k, r2(f.resta - x.ent), HOJE, null, 'renegociacao', rid]);
      const cat = catId('Renegociação');
      const sql = 'INSERT INTO parcelas(renegociacao_id,tipo,descricao,numero,total_parcelas,valor,categoria_id,origem,conta_id,cartao_id,fatura,data) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)';
      x.ps.forEach((v, i) => {
        const desc = `Renegociação fatura ${rotMes(f.k)} (${i + 1}/${x.n})`;
        if (dest === 'cartao') DB.exec(sql, [rid, 'D', desc, i + 1, x.n, v, cat, 'cartao', null, c.id, addM(prim, i), HOJE]);
        else DB.exec(sql, [rid, 'D', desc, i + 1, x.n, v, cat, 'conta', contaParc, null, null, addMData(prim, i)]);
      });
    });
    aviso('Renegociação registrada.');
  });
}

function rotativoFatura() {
  const c = cartao(V.cartao), f = infoFatura(c, V.fatura), prox = addM(f.k, 1);
  const opc = [1, 2, 3, 4, 5, 6].map(n => addM(f.k, n));
  const corpo = `<p>Fatura de <b>${rotMesLongo(f.k)}</b> · saldo não pago: <b>${dinheiro(f.resta)}</b></p>
  <div class="row g-3">
    <div class="col-12 col-sm-6"><label class="form-label">Entra na fatura de</label><select class="form-select" name="destino">${opc.map((k, i) => `<option value="${k}" ${i === 0 ? 'selected' : ''}>${rotMesLongo(k)}${i === 0 ? ' (a seguinte)' : ''} · vence ${rotData(vencimento(c, k))}</option>`).join('')}</select></div>
    <div class="col-6 col-sm-3"><label class="form-label">Juros % a.m.</label>${campoM('pct', 'juros', 14)}</div>
    <div class="col-6 col-sm-3"><label class="form-label">IOF/encargos R$</label>${campoM('dinheiro', 'encargos', 0)}</div>
  </div>
  <p class="mini mt-2 mb-0" id="rotAviso"></p><div class="previa mt-3" id="previa"></div>`;
  const meses = fm => Math.max(1, opc.indexOf(fm.destino.value) + 1);
  const calc = fm => r2(f.resta * Math.pow(1 + num(fm.juros.value) / 100, meses(fm)) + num(fm.encargos.value));   // juros de cada mês que o saldo fica parado
  abrirJanela('Saldo para o rotativo', corpo, botoesPadrao('Confirmar'), fm => {
    const at = () => { const v = calc(fm), n = meses(fm);
      $('#previa').innerHTML = `Entrará na fatura de <b>${rotMesLongo(fm.destino.value)}</b>: <b>${dinheiro(v)}</b> (juros/encargos <span class="neg">${dinheiro(v - f.resta)}</span>${n > 1 ? ` · ${n} meses de juros` : ''})`;
      $('#rotAviso').innerHTML = n > 1 ? '<i class="bi bi-exclamation-triangle text-warning"></i> Pela regra do Banco Central o rotativo vale só até a fatura seguinte; depois o banco precisa oferecer parcelamento. Confira com o seu banco.' : 'O saldo vai para a fatura escolhida com os juros do rotativo. Pela regra do Banco Central, o rotativo só pode ser usado por 30 dias; depois o banco precisa oferecer parcelamento.'; };
    aoMudar(at); at();
  }, async fm => {
    const v = calc(fm), dest = fm.destino.value;
    await DB.transacao(() => {
      const rid = DB.exec(`INSERT INTO renegociacoes(tipo,cartao_id,fatura,saldo,entrada,encargos,parcelas,juros_mes,valor_parcela,destino,primeira,data) VALUES ('rotativo',?,?,?,0,?,1,?,?,'cartao',?,?)`, [c.id, f.k, f.resta, r2(num(fm.encargos.value)), num(fm.juros.value), v, dest, HOJE]);
      DB.exec('INSERT INTO pagamentos_fatura(cartao_id,fatura,valor,data,tipo,renegociacao_id) VALUES (?,?,?,?,?,?)', [c.id, f.k, f.resta, HOJE, 'rotativo', rid]);
      DB.exec('INSERT INTO parcelas(renegociacao_id,tipo,descricao,numero,total_parcelas,valor,categoria_id,origem,cartao_id,fatura,data) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [rid, 'D', `Rotativo da fatura ${rotMes(f.k)}`, 1, 1, v, catId('Juros e encargos'), 'cartao', c.id, dest, HOJE]);
    });
    aviso(`Saldo enviado ao rotativo: entra na fatura de ${rotMesLongo(dest)}.`);
  });
}

/* ============================================================
   CONTAS
   ============================================================ */
const MEUS_BANCOS_BASE = ['Banco do Brasil', 'Nubank', 'C6 Bank', 'Caixa Tem'];
// bancos e bandeiras cadastrados pelo usuário (Ajustes → Bancos e bandeiras)
const listaCfg = k => { try { const v = JSON.parse(cfg(k, '[]')); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const bancosExtra = () => listaCfg('bancos_extra');
const bandeirasExtra = () => listaCfg('bandeiras_extra');
const meusBancos = () => [...new Set([...MEUS_BANCOS_BASE, ...bancosExtra()])];
const todosBancos = () => [...new Set([...meusBancos(), ...BANCOS_OUTROS])];
const BANCOS_OUTROS = ['Caixa', 'Itaú', 'Bradesco', 'Santander', 'Inter', 'PicPay', 'Mercado Pago', 'Sicoob', 'Sicredi', 'BTG Pactual', 'Banrisul', 'PagBank', 'Neon', 'Next', 'XP'];
const TIPOS_CONTA = ['Conta corrente', 'Conta salário', 'Conta digital', 'Poupança', 'Carteira', 'Benefício', 'Investimento'];
/* Lista com opção "Outro (digitar)": o campo de texto aparece numa linha própria, logo abaixo.
   O valor final fica sempre no input [name=nome] (lido normalmente no salvar). */
const OUTRO = '__outro';
function opcoesOutro(grupos, valor, rotOutro = 'Outro (digitar)') {
  const todas = grupos.flatMap(g => g[1]), achada = todas.find(o => normTxt(o) === normTxt(valor || ''));
  const sel = valor ? (achada || OUTRO) : '';
  return grupos.map(([g, ops]) => (g ? `<optgroup label="${esc(g)}">` : '') + ops.map(o => `<option ${o === sel ? 'selected' : ''}>${esc(o)}</option>`).join('') + (g ? '</optgroup>' : '')).join('')
    + `<option value="${OUTRO}" ${sel === OUTRO ? 'selected' : ''}>${rotOutro}</option>`;
}
function campoOutro(nome, rotulo, grupos, valor, { col = 'col-12', rotOutro = 'Outro (digitar)', rotCampo = 'Qual?', ph = 'Digite o nome', vazio = null } = {}) {
  const todas = grupos.flatMap(g => g[1]), ehOutro = !!valor && !todas.some(o => normTxt(o) === normTxt(valor));
  const gs = vazio != null ? [[null, []], ...grupos] : grupos;
  return `<div class="${col}"><label class="form-label">${rotulo}</label><select class="form-select" name="${nome}__sel" data-outro="${nome}">${vazio != null ? `<option value="" ${!valor ? 'selected' : ''}>${vazio}</option>` : ''}${opcoesOutro(gs, valor, rotOutro)}</select></div><!--outro-->
    <div class="col-12 linha-outro ${ehOutro ? '' : 'd-none'}" data-outro-de="${nome}"><label class="form-label">${rotCampo}</label><input class="form-control" name="${nome}" maxlength="40" value="${esc(valor || (vazio != null ? '' : todas[0] || ''))}" placeholder="${esc(ph)}"></div>`;
}
// liga o select ao campo de texto (vale para qualquer janela)
function sincOutro(sel, foco) {
  const f = sel.form, nome = sel.dataset.outro, inp = f[nome], linha = f.querySelector(`[data-outro-de="${nome}"]`);
  if (!inp || !linha) return;
  const outro = sel.value === OUTRO;
  linha.classList.toggle('d-none', !outro);
  if (!outro) inp.value = sel.value;
  else if (foco) { if ([...sel.options].some(o => o.value === inp.value)) inp.value = ''; inp.focus(); }
}
document.addEventListener('change', e => { if (e.target.matches && e.target.matches('select[data-outro]')) sincOutro(e.target, true); }, true);
document.addEventListener('input', e => {
  const t = e.target, linha = t.closest && t.closest('.linha-outro'); if (!linha) return;
  const sel = t.form[linha.dataset.outroDe + '__sel'], op = sel && [...sel.options].find(o => o.value !== OUTRO && normTxt(o.value) === normTxt(t.value));
  if (op) { sel.value = op.value; linha.classList.add('d-none'); }
}, true);
// nomes digitados entram na lista para as próximas vezes
function registrarExtra(chave, nome, base) {
  nome = String(nome || '').trim(); if (!nome || base.some(x => normTxt(x) === normTxt(nome))) return;
  const l = listaCfg(chave); if (!l.some(x => normTxt(x) === normTxt(nome))) { l.push(nome); setCfg(chave, JSON.stringify(l)); }
}
const empresasBenef = () => [...new Set([...EMPRESAS_BENEFICIO, ...listaCfg('empresas_extra')])];
const EMPRESAS_BENEFICIO = ['Pluxee', 'VR', 'Alelo', 'Ticket', 'Flash', 'Caju', 'iFood Benefícios', 'Swile', 'Vale Card'];
// VR e VA são saldos diferentes: cada um só vale nos lugares dele
const VALES = {
  VR: { rot: 'Vale-refeição', curto: 'VR', ic: 'bi-cup-hot', cor: '#f08c3c', onde: 'restaurantes, lanchonetes, praça de alimentação, padaria' },
  VA: { rot: 'Vale-alimentação', curto: 'VA', ic: 'bi-cart3', cor: '#3aa56b', onde: 'mercado, supermercado, açougue, hortifruti, padaria' },
  OU: { rot: 'Outros benefícios', curto: 'Benefício', ic: 'bi-gift', cor: '#8a7ad8', onde: 'onde a bandeira do benefício aceitar' }
};
const valeDe = a => { const n = normTxt((a?.nome || '') + ' ' + (a?.banco || '')); return /aliment|mercad|\bva\b/.test(n) ? 'VA' : /refei|\bvr\b/.test(n) ? 'VR' : 'OU'; };
// em que categorias cada cartão benefício pode ser usado (VR: comer fora · VA: mercado)
function beneficioServe(a, catNome) {
  const n = normTxt(catNome || ''), k = valeDe(a), nome = normTxt(a.nome + ' ' + (a.banco || ''));
  if (n.startsWith('beneficios')) return true;                      // recarga do próprio benefício
  if (k === 'VR') return n === 'alimentacao';
  if (k === 'VA') return n === 'mercado';
  if (/multi/.test(nome)) return ['alimentacao', 'mercado', 'transporte', 'combustivel', 'saude', 'farmacia', 'educacao', 'academia e esportes'].includes(n);
  if (/mobilid/.test(nome)) return ['transporte', 'combustivel'].includes(n);
  if (/combust/.test(nome)) return n === 'combustivel';
  if (/saude/.test(nome)) return ['saude', 'farmacia', 'consultas', 'exames', 'dentista'].includes(n);
  return false;
}
const USOS_BENEFICIO = ['Refeição', 'Alimentação', 'Multibenefícios', 'Mobilidade', 'Combustível', 'Saúde'];
const SELO_BANCO = { 'banco do brasil': ['BB', '#f2c200', '#1a3f8f'], 'nubank': ['Nu', '#7a2fd0', '#ffffff'], 'c6 bank': ['C6', '#1b1b1b', '#ffffff'], 'caixa tem': ['CT', '#0a6fb5', '#ffffff'], 'caixa': ['CX', '#0a6fb5', '#ffffff'],
  'itau': ['It', '#ec7000', '#ffffff'], 'bradesco': ['Br', '#cc092f', '#ffffff'], 'santander': ['Sa', '#d20f0f', '#ffffff'], 'inter': ['In', '#ff7a00', '#ffffff'], 'picpay': ['PP', '#11c76f', '#ffffff'], 'mercado pago': ['MP', '#00a6e6', '#ffffff'],
  'pluxee': ['Px', '#16a34a', '#ffffff'], 'vr': ['VR', '#0f9d58', '#ffffff'], 'alelo': ['Al', '#00804a', '#ffffff'], 'ticket': ['Tk', '#d6001c', '#ffffff'], 'flash': ['Fl', '#e5336d', '#ffffff'], 'caju': ['Cj', '#f26b3a', '#ffffff'] };
/* selo com as iniciais e uma cor (não é o logotipo do banco) */
let LOGOS = null;
const chaveLogo = (tipo, nome) => 'logo.' + tipo + '.' + normTxt(nome);
function logoDe(tipo, nome) {
  if (!nome) return null;
  if (!LOGOS) { LOGOS = {}; DB.todos("SELECT chave, valor FROM config WHERE chave LIKE 'logo.%'").forEach(x => { LOGOS[x.chave] = x.valor; }); }
  const k = chaveLogo(tipo, nome);
  return LOGOS[k] || (typeof LOGOS_PADRAO !== 'undefined' && LOGOS_PADRAO[k]) || null;
}
const BANDEIRAS = ['Visa', 'Mastercard', 'Elo', 'American Express', 'Hipercard'];
const todasBandeiras = () => [...new Set([...BANDEIRAS, ...bandeirasExtra()])];
const CURTO_BAND = { 'American Express': 'Amex', 'Hipercard': 'Hiper' };
const logoBandeira = (nome, alt = 22) => { const l = logoDe('band', nome); return l ? `<img class="logo-band" src="${l}" alt="${esc(nome)}" style="height:${alt}px">` : `<span class="cc-band">${esc(CURTO_BAND[nome] || nome || '')}</span>`; };
function lerImagemLogo(arq) {
  return new Promise((ok, erro) => {
    const fr = new FileReader();
    fr.onerror = () => erro(new Error('Não consegui ler a imagem.'));
    fr.onload = () => { const im = new Image(); im.onerror = () => erro(new Error('Arquivo de imagem inválido.')); im.onload = () => {
      const max = 160, k = Math.min(1, max / Math.max(im.width || max, im.height || max)), w = Math.max(1, Math.round((im.width || max) * k)), h = Math.max(1, Math.round((im.height || max) * k));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(im, 0, 0, w, h); ok(cv.toDataURL('image/png'));
    }; im.src = fr.result; };
    fr.readAsDataURL(arq);
  });
}
function seloBanco(nome, tamanho = 38) {
  if (!nome) return '';
  const lg = logoDe('banco', nome);
  if (lg) return `<img class="selo-banco selo-img" src="${lg}" alt="${esc(nome)}" title="${esc(nome)}" style="width:${tamanho}px;height:${tamanho}px">`;
  const k = normTxt(nome), d = SELO_BANCO[k] || SELO_BANCO[Object.keys(SELO_BANCO).find(x => k.includes(x))] || null;
  const ini = d ? d[0] : nome.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('');
  let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 360;
  const fundo = d ? d[1] : `hsl(${h} 45% 38%)`, cor = d ? d[2] : '#fff';
  return `<span class="selo-banco" style="--sb:${fundo};--sbc:${cor};width:${tamanho}px;height:${tamanho}px;font-size:${Math.round(tamanho * 0.38)}px" title="${esc(nome)}">${esc(ini)}</span>`;
}
const iconeConta = t => t === 'Carteira' ? 'bi-cash-coin' : t === 'Benefício' ? 'bi-basket2' : t === 'Conta salário' ? 'bi-briefcase' : 'bi-bank';
const rotTipoConta = t => t === 'Carteira' ? 'Carteira (dinheiro)' : t === 'Benefício' ? 'Cartão benefício (VR, VA…)' : t;
const nomeContaCurto = a => { if (a.tipo === 'Carteira') return `${a.nome} (dinheiro)`; const comBanco = a.banco && !normTxt(a.nome).includes(normTxt(a.banco)) ? `${a.nome} · ${a.banco}` : a.nome; return comBanco.length <= 28 ? comBanco : a.nome; };   // nome do banco só se couber
const nomeContaCompleto = a => a.tipo === 'Carteira' ? `${a.nome} (dinheiro)` : a.tipo === 'Benefício' ? `${a.nome} · benefício` : `${a.nome}${a.banco && !normTxt(a.nome).includes(normTxt(a.banco)) ? ' · ' + a.banco : ''} · ${a.tipo}`;

function telaContas() {
  const ac = contas(), R = resumoSaldos();
  return `<div class="d-flex justify-content-between align-items-center mb-3">
    <h1 class="h4 fw-bold mb-0">Contas e carteira</h1>
    <button class="btn btn-dark btn-sm" data-acao="novaConta"><i class="bi bi-plus-lg me-1"></i>Nova conta</button></div>
  ${(() => { const faltam = meusBancos().filter(b => !contas().some(a => normTxt(a.banco || a.nome).includes(normTxt(b).replace(' bank', '')))); return faltam.length ? `<div class="painel mb-3 py-2"><span class="mini me-2">Cadastro rápido:</span>${faltam.map(b => `<button class="btn btn-sm btn-outline-dark me-1 mb-1" data-acao="bancoRapido" data-id="${esc(b)}"><i class="bi bi-plus-lg"></i> ${esc(b)}</button>`).join('')}<button class="btn btn-sm btn-outline-dark me-1 mb-1" data-acao="novoCartaoBeneficio"><i class="bi bi-plus-lg"></i> Cartão benefício</button></div>` : ''; })()}
  <div class="row g-3 mb-3">
    <div class="col-6 col-md-4"><div class="kpi kpi-ic" style="--kc:#2f9e44"><i class="bi bi-cash-coin kpi-i"></i><span>Dinheiro em espécie</span><b>${dinheiro(R.dinheiroVivo)}</b></div></div>
    <div class="col-6 col-md-4"><div class="kpi kpi-ic" style="--kc:#3d9bd6"><i class="bi bi-bank kpi-i"></i><span>Nas contas</span><b>${dinheiro(R.bancos)}</b></div></div>
    <div class="col-12 col-md-4"><div class="kpi kpi-ic" style="--kc:#2366c4"><i class="bi bi-wallet2 kpi-i"></i><span>Total disponível</span><b class="${R.dinheiroVivo + R.bancos < 0 ? 'neg' : ''}">${dinheiro(R.dinheiroVivo + R.bancos)}</b><span>dinheiro + contas</span></div></div>
    ${Object.keys(VALES).filter(k => k in R.vales).map(k => `<div class="col-6"><div class="kpi kpi-benef" style="--vc:${VALES[k].cor}"><span><i class="bi ${VALES[k].ic}"></i> ${VALES[k].rot}</span><b>${dinheiro(R.vales[k])}</b><span>${k === 'OU' ? 'fora do total' : VALES[k].onde.split(', ').slice(0, 2).join(', ') + ' · fora do total'}</span></div></div>`).join('')}
  </div>
  ${ac.length ? `<div class="row g-3">${ac.map(a => {
    const hoje = saldoConta(a.id), fim = saldoConta(a.id, (() => { const [y, m] = V.mes.split('-').map(Number); return V.mes + '-' + pad(diasNoMes(y, m)); })(), true);
    const aConf = DB.valor("SELECT COALESCE(SUM(CASE tipo WHEN 'R' THEN valor ELSE -valor END),0) FROM parcelas WHERE origem='conta' AND conta_id=? AND pendente=1", [a.id]);
    const corT = a.tipo === 'Benefício' ? VALES[valeDe(a)].cor : a.tipo === 'Carteira' ? '#2f9e44' : a.tipo === 'Conta salário' ? '#f08c00' : '#3d9bd6';
    return `<div class="col-md-6 col-xl-4"><section class="conta-card clicavel h-100" style="--tc:${corT}" data-acao="editarConta" data-id="${a.id}">
      <div class="d-flex align-items-center gap-2">${a.banco && a.tipo !== 'Carteira' ? seloBanco(a.banco, 34) : `<span class="conta-ic"><i class="bi ${iconeConta(a.tipo)}"></i></span>`}
        <div class="min-w-0 flex-grow-1"><div class="t text-truncate">${esc(a.nome)}</div><div class="conta-tipo">${esc(a.tipo === 'Benefício' ? VALES[valeDe(a)].rot : rotTipoConta(a.tipo))}</div></div></div>
      <div class="d-flex align-items-center justify-content-between gap-2"><div class="conta-saldo ${hoje < 0 ? 'neg' : ''}">${dinheiro(hoje)}</div><button type="button" class="btn btn-sm btn-outline-secondary btn-ajuste" data-acao="ajustarSaldo" data-id="${a.id}" title="Acertar com o saldo do banco"><i class="bi bi-sliders"></i> Ajustar saldo</button></div>
      <div class="conta-rodape"><span><i class="bi bi-calendar-check"></i> fim de ${rotMes(V.mes)}: <b>${dinheiro(fim)}</b></span>${Math.abs(aConf) > 0.004 ? `<span class="a-conf"><i class="bi bi-hourglass-split"></i> ${aConf > 0 ? '+' : '−'} ${dinheiro(Math.abs(aConf))} a confirmar</span>` : ''}</div></section></div>`;
  }).join('')}</div>
  <p class="mini mt-3">Saldo de hoje = saldo inicial + receitas (salário, Pix recebido…) − débitos, Pix, parcelas e pagamentos de fatura até hoje.</p>` :
    `<div class="painel vazio"><i class="bi bi-bank"></i><p>Cadastre suas contas (corrente, salário, digital) com o banco de cada uma, a carteira para o dinheiro em espécie e os cartões benefício (Pluxee, VR, Alelo…).</p>
     <button class="btn btn-dark" data-acao="novaConta">Cadastrar conta</button></div>`}`;
}
/* ajuste de saldo: você digita quanto tem no banco e o aplicativo acerta a diferença (não conta como receita nem despesa) */
function abrirAjusteSaldo(id) {
  const a = conta(id); if (!a) return;
  const hist = DB.todos('SELECT * FROM ajustes_saldo WHERE conta_id=? ORDER BY data DESC, id DESC LIMIT 12', [id]);
  const manuais = DB.todos("SELECT id, descricao, tipo, valor, data FROM lancamentos WHERE conta_id=? AND cartao_id IS NULL AND pendente=0 AND (lower(descricao) LIKE '%ajuste%' OR lower(descricao) LIKE '%acerto%') ORDER BY data", [id]);
  const corpo = `<div class="aj-topo">${a.banco && a.tipo !== 'Carteira' ? seloBanco(a.banco, 38) : `<span class="conta-ic"><i class="bi ${iconeConta(a.tipo)}"></i></span>`}<div><b>${esc(a.nome)}</b><div class="mini">Saldo no aplicativo hoje: <b>${dinheiro(saldoConta(id))}</b></div></div></div>
    <div class="row g-3 mt-1">
      <div class="col-12 col-sm-7"><label class="form-label">Saldo no banco agora</label>${campoM('dinheiro', 'saldo_banco', '', 'data-neg')}</div>
      <div class="col-12 col-sm-5"><label class="form-label">Data</label><input class="form-control" type="date" name="data" value="${HOJE}" max="${HOJE}"></div>
      <div class="col-12"><div class="aj-prev" id="ajPrev"><i class="bi bi-info-circle"></i> Digite o saldo que aparece no aplicativo do banco.</div></div>
      ${manuais.length ? `<div class="col-12"><div class="painel p-3"><label class="form-check mb-1"><input class="form-check-input" type="checkbox" name="converter" checked> <b>Transformar meus lançamentos de ajuste em ajuste de saldo</b></label>
        <div class="mini mb-2">Eles saem de Receitas e Despesas, e o ajuste acerta o saldo com o banco.</div>
        ${manuais.map(m => `<div class="aj-linha"><span>${esc(m.descricao)} · ${rotData(m.data)}</span><b class="${m.tipo === 'R' ? 'pos' : 'neg'}">${m.tipo === 'R' ? '+' : '−'} ${dinheiro(m.valor)}</b></div>`).join('')}</div></div>` : ''}
      <div class="col-12"><label class="form-label">Observação (opcional)</label><input class="form-control" name="observacao" maxlength="120" placeholder="Ex.: acerto com o extrato"></div>
      ${hist.length ? `<div class="col-12"><div class="fw-semibold mb-1"><i class="bi bi-clock-history me-1"></i>Ajustes anteriores</div>${hist.map(h => `<div class="aj-linha"><span>${rotData(h.data)}${h.observacao ? ' · ' + esc(h.observacao) : ''}</span><b class="${h.valor >= 0 ? 'pos' : 'neg'}">${h.valor >= 0 ? '+' : '−'} ${dinheiro(Math.abs(h.valor))}</b><button type="button" class="btn btn-sm btn-link text-danger p-0 ms-2" data-ajdel="${h.id}" title="Desfazer este ajuste"><i class="bi bi-x-circle"></i></button></div>`).join('')}</div>` : ''}
    </div><div class="text-danger small mt-2" id="erro"></div>`;
  abrirJanela('Ajustar saldo', corpo, botoesPadrao('Ajustar'), f => {
    const at = () => {
      const conv = f.converter?.checked ? manuais.reduce((s2, m) => s2 + (m.tipo === 'R' ? -m.valor : m.valor), 0) : 0;   // tirar os lançamentos de ajuste muda o saldo do app
      const app = r2(saldoConta(id, f.data.value || HOJE) + conv), alvo = f.saldo_banco.value ? r2(num(f.saldo_banco.value)) : null;
      if (alvo == null) { $('#ajPrev').innerHTML = '<i class="bi bi-info-circle"></i> Digite o saldo que aparece no aplicativo do banco.'; return; }
      const d = r2(alvo - app);
      $('#ajPrev').innerHTML = Math.abs(d) < 0.005 ? `<i class="bi bi-check-circle-fill text-success"></i> Já está igual ao banco${conv ? ' (depois de transformar os lançamentos)' : ''}.` : `<i class="bi bi-sliders"></i> Ajuste de <b class="${d > 0 ? 'pos' : 'neg'}">${d > 0 ? '+' : '−'} ${dinheiro(Math.abs(d))}</b>: o saldo fica <b>${dinheiro(alvo)}</b>. Não entra em receitas nem despesas.`;
    };
    aoMudar(at); at();
    document.querySelectorAll('#janela [data-ajdel]').forEach(b => b.onclick = async () => { if (!confirm('Desfazer este ajuste? O saldo volta ao que era antes dele.')) return; await DB.transacao(() => DB.exec('DELETE FROM ajustes_saldo WHERE id=?', [Number(b.dataset.ajdel)])); aviso('Ajuste desfeito.'); abrirAjusteSaldo(id); });
  }, async f => {
    if (!f.saldo_banco.value.trim()) { $('#erro').textContent = 'Digite o saldo do banco.'; return false; }
    const data = f.data.value || HOJE; if (data > HOJE) { $('#erro').textContent = 'A data não pode ser no futuro.'; return false; }
    const alvo = r2(num(f.saldo_banco.value));
    await DB.transacao(() => {
      if (f.converter?.checked) manuais.forEach(m => { DB.exec('DELETE FROM recebimentos WHERE lancamento_id=?', [m.id]); excluirLancamentoBD(m.id); });
      const d = r2(alvo - saldoConta(id, data));
      if (Math.abs(d) >= 0.005) DB.exec('INSERT INTO ajustes_saldo(conta_id,data,valor,saldo_banco,observacao) VALUES (?,?,?,?,?)', [id, data, d, alvo, f.observacao.value.trim() || null]);
    });
    aviso(`Saldo de ${a.nome} ajustado para ${dinheiro(alvo)}.`);
  });
}
function abrirConta(id, padrao = {}) {
  const a = id ? conta(id) : Object.assign({ nome: '', banco: '', tipo: 'Conta corrente', saldo_inicial: 0 }, padrao);
  const corpo = `<div class="row g-3">
    <div class="col-12"><label class="form-label">Tipo</label><select class="form-select" name="tipo">${TIPOS_CONTA.map(t => `<option value="${t}" ${t === a.tipo ? 'selected' : ''}>${rotTipoConta(t)}</option>`).join('')}</select></div>
    <div class="col-12 f-banco"><label class="form-label lbl-banco">Banco</label><select class="form-select" name="banco__sel" data-outro="banco"></select></div>
    <div class="col-12 linha-outro d-none" data-outro-de="banco"><label class="form-label lbl-outro-banco">Nome do banco</label><input class="form-control" name="banco" maxlength="40" value="${esc(a.banco || '')}" placeholder="Digite o nome"></div>
    <div class="col-sm-6 f-uso"><label class="form-label">Uso do benefício</label><select class="form-select" name="uso__sel" data-outro="uso">${opcoesOutro([[null, USOS_BENEFICIO]], USOS_BENEFICIO.find(u => normTxt(a.nome || '').includes(normTxt(u))) || (a.tipo === 'Benefício' && a.id ? '' : 'Refeição'), 'Outro (digitar)')}</select></div>
    <div class="col-12 linha-outro d-none" data-outro-de="uso"><label class="form-label">Qual uso?</label><input class="form-control" name="uso" maxlength="30" value="${esc(USOS_BENEFICIO.find(u => normTxt(a.nome || '').includes(normTxt(u))) || 'Refeição')}" placeholder="Ex.: Cultura"></div>
    ${(() => { // VR/VA: quem paga e recarga mensal (puxa da empresa)
      const rec = id ? DB.um("SELECT * FROM assinaturas WHERE conta_id=? AND tipo='R' AND forma='beneficio' ORDER BY ativo DESC, id LIMIT 1", [id]) : null;
      const emps = empresas(), pag = a.benef_pagador || (rec && rec.empresa_id ? 'empresa' : emps.length ? 'empresa' : 'eu');
      const empSel = a.benef_empresa_id || rec?.empresa_id || (emps.find(e => ['CLT', 'Servidor público', 'Estágio'].includes(e.vinculo)) || emps[0] || {}).id;
      return `<div class="col-12 f-uso"><div class="benef-pag"><label class="form-label">Quem paga este benefício?</label>
        <div class="seg seg-cats mb-2" role="group">${[['empresa', 'bi-building', 'Empresa'], ['eu', 'bi-person', 'Eu mesmo'], ['outro', 'bi-people', 'Terceiros']].map(([v, ic, r]) => `<input type="radio" class="btn-check" name="benef_pagador" id="bp_${v}" value="${v}" ${pag === v ? 'checked' : ''}><label class="btn" for="bp_${v}"><i class="bi ${ic} me-1"></i>${r}</label>`).join('')}</div>
        <div class="row g-2">
          <div class="col-12 f-bp-empresa">${emps.length ? `<select class="form-select" name="benef_empresa_id">${emps.map(e => `<option value="${e.id}" ${e.id == empSel ? 'selected' : ''}>${esc(e.nome)} · ${esc(e.vinculo)}</option>`).join('')}</select>` : '<div class="vazio-bonito py-2"><i class="bi bi-building"></i><div>Nenhuma empresa cadastrada. <a href="#" data-acao="novaEmpresa">Cadastrar empresa</a></div></div>'}</div>
          <div class="col-12 f-bp-outro">${selectPessoa('benef_pagador_nome', a.benef_pagador_nome || '')}<div class="mini mt-1">Escolha da lista de pessoas ou "Nova pessoa" para cadastrar.</div></div>
          <div class="col-sm-6"><label class="form-label">Recarga mensal</label>${campoM('dinheiro', 'benef_recarga', rec && rec.ativo ? rec.valor : '')}</div>
          <div class="col-6 col-sm-3"><label class="form-label">Dia</label><input class="form-control" name="benef_dia" type="number" min="1" max="31" value="${rec?.dia || 1}"></div>
          <div class="col-6 col-sm-3 d-flex align-items-end pb-2"><div class="form-check"><input class="form-check-input" type="checkbox" id="benefUtil" name="benef_util" ${rec?.dia_util ? 'checked' : ''}><label class="form-check-label" for="benefUtil">dia útil</label></div></div>
          <div class="col-12 mini">A recarga entra como "a confirmar" e só soma no saldo do cartão depois que você confirmar.</div>
        </div></div></div>`; })()}
    <div class="col-12"><label class="form-label">Nome / apelido</label><input class="form-control" name="nome" required maxlength="40" value="${esc(a.nome)}" placeholder="Ex.: Nubank, Carteira"></div>
    <div class="col-12"><label class="form-label">Saldo inicial (R$)</label><div class="input-group">${campoM('dinheiro', 'saldo_inicial', a.saldo_inicial, 'data-neg')}<button type="button" class="btn btn-outline-secondary" id="btnSinal" title="Saldo negativo (conta no vermelho)">±</button></div></div>
  </div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${id ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i> Excluir</button>' : ''}${id ? btnArquivar('contas', id) : ''}${botoesPadrao('Salvar')}`;
  abrirJanela(id ? 'Editar conta' : 'Nova conta', corpo, rodape, f => {
    const at = () => {
      const cart = f.tipo.value === 'Carteira';
      f.querySelectorAll('.f-banco').forEach(e => e.classList.toggle('d-none', cart));
      const benef = f.tipo.value === 'Benefício';
      f.querySelectorAll('.f-uso').forEach(e => e.classList.toggle('d-none', !benef));
      const bp = f.querySelector('[name=benef_pagador]:checked')?.value;
      f.querySelector('.f-bp-empresa')?.classList.toggle('d-none', bp !== 'empresa'); f.querySelector('.f-bp-outro')?.classList.toggle('d-none', bp !== 'outro');
      if (!benef) f.querySelector('[data-outro-de="uso"]').classList.add('d-none'); else sincOutro(f.uso__sel);
      f.querySelector('.f-banco').classList.toggle('col-sm-6', benef);
      f.querySelector('.lbl-banco').textContent = benef ? 'Empresa do benefício' : 'Banco';
      f.querySelector('.lbl-outro-banco').textContent = benef ? 'Nome da empresa' : 'Nome do banco';
      const sb = f.banco__sel;
      if (sb.dataset.tipo !== String(benef)) {
        const primeira = sb.dataset.tipo === undefined, atual = f.banco.value.trim();
        const grupos = benef ? [[null, empresasBenef()]] : [['Meus bancos', meusBancos()], ['Outros bancos', todosBancos().filter(b => !meusBancos().includes(b))]];
        const todas = grupos.flatMap(g => g[1]);
        // ao trocar o tipo, um nome que não é da nova lista não vira "Outro": volta para o primeiro da lista
        const valor = todas.some(b => normTxt(b) === normTxt(atual)) || (primeira && atual) ? atual : todas[0];
        sb.innerHTML = opcoesOutro(grupos, valor);
        f.banco.value = valor;
        sb.dataset.tipo = String(benef);
      }
      if (cart) f.querySelector('[data-outro-de="banco"]').classList.add('d-none'); else sincOutro(sb);
      if (!id && !f.nome.dataset.mexeu) f.nome.value = cart ? 'Carteira' : benef ? [f.banco.value.trim(), f.uso.value].filter(Boolean).join(' ') : [f.banco.value.trim(), f.tipo.value === 'Conta salário' ? 'salário' : ''].filter(Boolean).join(' ');
    };
    f.nome.addEventListener('input', () => { f.nome.dataset.mexeu = '1'; });
    $('#btnSinal').onclick = () => { setM(f.saldo_inicial, -num(f.saldo_inicial.value)); };
    aoMudar(at); at();
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      const usado = DB.valor('SELECT (SELECT COUNT(*) FROM parcelas WHERE conta_id=? AND pendente=0)+(SELECT COUNT(*) FROM pagamentos_fatura WHERE conta_id=?)', [id, id]);
      if (usado) return arquivar('contas', id);
      if (!confirm('Excluir esta conta? Os fixos dela param e o que estava “a confirmar” some.')) return;
      await DB.transacao(() => excluirContaBD(id));
      fecharJanela(); aviso('Conta excluída.'); render();
    };
  }, async f => {
    const nome = f.nome.value.trim();
    if (!nome) { $('#erro').textContent = 'Informe o nome.'; return false; }
    const banco = f.tipo.value === 'Carteira' ? null : (f.banco.value.trim() || null);
    if (f.banco__sel.value === OUTRO && !banco) { $('#erro').textContent = f.tipo.value === 'Benefício' ? 'Digite o nome da empresa.' : 'Digite o nome do banco.'; f.banco.focus(); return false; }
    const p = [nome, banco, f.tipo.value, r2(num(f.saldo_inicial.value))];
    if (banco) await DB.transacao(() => f.tipo.value === 'Benefício' ? registrarExtra('empresas_extra', banco, EMPRESAS_BENEFICIO) : registrarExtra('bancos_extra', banco, todosBancos()));
    const benef = f.tipo.value === 'Benefício', bp = benef ? (f.querySelector('[name=benef_pagador]:checked')?.value || 'eu') : null;
    const bEmp = bp === 'empresa' && f.benef_empresa_id ? Number(f.benef_empresa_id.value) : null, bNome = bp === 'outro' ? f.benef_pagador_nome.value.trim() : null;
    if (bp === 'empresa' && !bEmp) { $('#erro').textContent = 'Cadastre a empresa ou escolha "Eu mesmo".'; return false; }
    if (bp === 'outro' && !bNome) { $('#erro').textContent = 'Informe quem paga o benefício.'; f.benef_pagador_nome.focus(); return false; }
    await DB.transacao(() => {
      const cid = id ? (DB.exec('UPDATE contas SET nome=?,banco=?,tipo=?,saldo_inicial=?,benef_pagador=?,benef_empresa_id=?,benef_pagador_nome=? WHERE id=?', [...p, bp, bEmp, bNome, id]), id)
        : DB.exec('INSERT INTO contas(nome,banco,tipo,saldo_inicial,benef_pagador,benef_empresa_id,benef_pagador_nome) VALUES (?,?,?,?,?,?,?)', [...p, bp, bEmp, bNome]);
      if (!benef) return;
      // recarga mensal ligada a quem paga (empresa, você ou outra pessoa)
      const val = r2(num(f.benef_recarga.value)), dia = Math.min(31, Math.max(1, int(f.benef_dia.value) || 1)), util = f.benef_util.checked ? 1 : 0;
      const fonte = bp === 'empresa' ? (empresa(bEmp)?.nome || '') : bp === 'outro' ? bNome : titular();
      const desc = valeDe({ nome, banco }) === 'VA' ? 'Vale-alimentação' : valeDe({ nome, banco }) === 'VR' ? 'Vale-refeição' : 'Recarga ' + nome;
      const rec = DB.um("SELECT id FROM assinaturas WHERE conta_id=? AND tipo='R' AND forma='beneficio' ORDER BY ativo DESC, id LIMIT 1", [cid]);
      if (val > 0) {
        if (rec) DB.exec('UPDATE assinaturas SET valor=?, dia=?, dia_util=?, empresa_id=?, fonte=?, ativo=1 WHERE id=?', [val, dia, util, bEmp, fonte, rec.id]);
        else DB.exec("INSERT INTO assinaturas(tipo,descricao,fonte,valor,forma,conta_id,dia,dia_util,categoria_id,inicio,empresa_id) VALUES ('R',?,?,?,?,?,?,?,?,?,?)", [desc, fonte, val, 'beneficio', cid, dia, util, catId('Benefícios (VR/VA)'), HOJE.slice(0, 7), bEmp]);
      } else if (rec) DB.exec('UPDATE assinaturas SET ativo=0 WHERE id=?', [rec.id]);
    });
    if (f.tipo.value === 'Benefício') await processarAssinaturas();
    aviso('Conta salva.');
  });
}

/* ============================================================
   SALÁRIO, RECEBIMENTOS, BENEFÍCIOS E GASTOS FIXOS
   ============================================================ */
const difMeses = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
/* em que parcela do ano cai o mês k (cobrança anual), ou null se não há cobrança */
function parcelaDoMes(a, k) {
  if (k < a.inicio || (a.fim && k > a.fim)) return null;
  if (a.periodo !== 'anual') return { idx: 0, n: 1 };
  const n = Math.max(1, a.parcelas_ano || 1), y = Number(k.slice(0, 4));
  for (const yy of [y, y - 1]) { const d = difMeses(`${yy}-${pad(a.mes || 1)}`, k); if (d >= 0 && d < n) return { idx: d, n }; }
  return null;
}
function custoAssinatura(a, idx = 0, n = 1) {
  if (a.tipo === 'R') return { base: a.valor, enc: 0, total: a.valor };
  const baseTotal = a.moeda && a.valor_moeda > 0 && a.cotacao > 0 ? r2(a.valor_moeda * a.cotacao) : a.valor;
  const base = n > 1 ? dividir(baseTotal, n, 0)[idx] : baseTotal;
  const enc = r2(base * (a.iof_pct || 0) / 100 + (idx === 0 ? (a.taxa_fixa || 0) : 0));
  return { base, enc, total: r2(base + enc) };
}
/* custo médio por mês (cobrança anual dividida por 12) */
function custoMensal(a) {
  if (a.tipo === 'R' || a.periodo !== 'anual') return custoAssinatura(a);
  const n = Math.max(1, a.parcelas_ano || 1); let base = 0, enc = 0;
  for (let i = 0; i < n; i++) { const c = custoAssinatura(a, i, n); base += c.base; enc += c.enc; }
  return { base: r2(base / 12), enc: r2(enc / 12), total: r2((base + enc) / 12), anual: r2(base + enc) };
}
const reembolsoDe = (a, total) => a.reemb_pessoa ? r2(a.reemb_valor > 0 ? Math.min(a.reemb_valor, total) : total) : 0; // vazio (dados antigos) = tudo
/* N-ésimo dia útil do mês (pula sábados e domingos; feriados não são considerados) */
function diaUtil(y, m, n) {
  let cont = 0, ult = 1;
  for (let d = 1; d <= diasNoMes(y, m); d++) { const w = new Date(y, m - 1, d).getDay(); if (w !== 0 && w !== 6) { cont++; ult = d; if (cont === n) return d; } }
  return ult;
}
function dataRecorrente(a, k) {
  const [y, m] = k.split('-').map(Number);
  if (a.regra === 'ipva_sp' && a.regra_param != null) { const anoCampanha = m >= (a.mes || 1) ? y : y - 1; return k + '-' + pad(Math.min(diaIpvaSP(anoCampanha, Number(a.regra_param)).dia, diasNoMes(y, m))); }
  if (a.regra === 'lic_sp') return k + '-' + pad(diasNoMes(y, m));
  return k + '-' + pad(a.dia_util ? diaUtil(y, m, a.dia) : Math.min(a.dia, diasNoMes(y, m)));
}
function holeriteDe(a) { try { return JSON.parse(a.holerite || '[]') || []; } catch (e) { return []; } }
function resumoHolerite(bruto, itens) {
  const prov = r2(itens.filter(i => i.t === 'P').reduce((s, i) => s + (i.valor || 0), 0));
  const descs = itens.filter(i => i.t === 'D');
  const inss = r2(descs.filter(i => /inss/i.test(i.nome)).reduce((s, i) => s + (i.valor || 0), 0));
  const irrf = r2(descs.filter(i => /irrf|imposto de renda|\bir\b/i.test(i.nome)).reduce((s, i) => s + (i.valor || 0), 0));
  const desc = r2(descs.reduce((s, i) => s + (i.valor || 0), 0));
  return { prov, inss, irrf, outros: r2(desc - inss - irrf), desc, liquido: r2((bruto || 0) + prov - desc) };
}

/* lança automaticamente salário, rendas e gastos fixos, do início até o mês atual */
/* ---------- confirmação: o que foi lançado sozinho só entra no saldo depois de você confirmar ---------- */
const pendentes = (ate = null) => DB.todos(`SELECT l.*, c.nome conta_nome, c.tipo conta_tipo FROM lancamentos l LEFT JOIN contas c ON c.id=l.conta_id WHERE l.pendente=1 ${ate ? 'AND l.data<=?' : ''} ORDER BY l.data, l.id`, ate ? [ate] : []);
// o líquido que caiu de verdade manda: a diferença para o bruto vira "outros descontos" (ou, se veio mais, aumenta o bruto)
function acertarHolerite(rid) {
  const r = DB.um('SELECT bruto, inss, irrf, outros_desc, liquido FROM recebimentos WHERE id=?', [rid]); if (!r || !(r.liquido > 0)) return;
  if (Math.abs(r.bruto - r.inss - r.irrf - r.outros_desc - r.liquido) < 0.005) return;
  const outros = r2(r.bruto - r.inss - r.irrf - r.liquido);
  if (outros >= 0) DB.exec('UPDATE recebimentos SET outros_desc=? WHERE id=?', [outros, rid]);
  else DB.exec('UPDATE recebimentos SET bruto=?, outros_desc=0 WHERE id=?', [r2(r.liquido + r.inss + r.irrf), rid]);
}
function confirmarLancBD(lid, mud = {}) {   // dentro de uma transação
  const l = DB.um('SELECT * FROM lancamentos WHERE id=?', [lid]); if (!l) return null;
  const d = { ...l, ...mud, pendente: 0 };
  DB.exec('UPDATE lancamentos SET valor=?, data=?, conta_id=?, observacao=?, pendente=0 WHERE id=?', [d.valor, d.data, d.conta_id, d.observacao, lid]);
  DB.exec('DELETE FROM parcelas WHERE lancamento_id=?', [lid]);
  gerarParcelas(lid, d);
  DB.exec('UPDATE recebimentos SET liquido=?, data=?, conta_id=? WHERE lancamento_id=?', [d.valor, d.data, d.conta_id, lid]);
  DB.todos('SELECT id FROM recebimentos WHERE lancamento_id=?', [lid]).forEach(r => acertarHolerite(r.id));
  return d;
}
async function confirmarLanc(lid, mud = {}) {
  const l = DB.um('SELECT * FROM lancamentos WHERE id=?', [lid]); if (!l) return;
  let d = null;
  await DB.transacao(() => { d = confirmarLancBD(lid, mud); });
  aviso(`${l.tipo === 'R' ? 'Recebimento' : 'Pagamento'} confirmado: ${dinheiro(d.valor)} ${l.tipo === 'R' ? 'entrou' : 'saiu'}${d.conta_id ? ' em ' + (conta(d.conta_id)?.nome || 'conta') : ''}.`); render();
}
function abrirConfirmar(lid) {
  const l = DB.um('SELECT * FROM lancamentos WHERE id=?', [lid]); if (!l) return;
  const rec = l.tipo === 'R', ct = conta(l.conta_id), ehVale = ct?.tipo === 'Benefício';
  const corpo = `<div class="previa mb-3"><div class="fw-semibold">${esc(l.descricao)}</div><div class="mini">Previsto para ${rotData(l.data)} · ${dinheiro(l.valor)}${l.de_quem ? ' · de ' + esc(l.de_quem) : ''}${ct ? ' · ' + esc(ct.nome) : ''}</div></div>
    <div class="row g-3">
      <div class="col-6"><label class="form-label">${rec ? 'Quanto recebi de verdade' : 'Valor pago'}</label>${campoM('dinheiro', 'valor', l.valor)}<div class="conf-dif mini mt-1" id="confDif"></div></div>
      <div class="col-6"><label class="form-label">${rec ? 'Recebi em' : 'Paguei em'}</label><input class="form-control" name="data" type="date" value="${l.data <= HOJE ? l.data : HOJE}"></div>
      <div class="col-12"><label class="form-label">${ehVale ? 'Cartão benefício' : rec ? 'Entrou na conta' : 'Saiu da conta'}</label><select class="form-select" name="conta_id">${opcoesContas(l.conta_id, x => ehVale ? x.tipo === 'Benefício' : x.tipo !== 'Benefício')}</select></div>
      ${l.assinatura_id ? `<div class="col-12 d-none" id="confPrevBox"><div class="form-check form-switch conf-prev"><input class="form-check-input" type="checkbox" role="switch" name="atualizar_prev" id="confPrev"><label class="form-check-label" for="confPrev">Usar este valor como <b>previsão dos próximos meses</b><span class="mini d-block">Deixe desligado se o valor muda todo mês (hora extra, faltas, comissão).</span></label></div></div>` : ''}
      <div class="col-12"><label class="form-label">Observação (opcional)</label><input class="form-control" name="observacao" maxlength="200" value="${esc(l.observacao && !/Lançado automaticamente/.test(l.observacao) ? l.observacao : '')}"></div>
    </div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `<button type="button" class="btn btn-outline-danger me-auto btn-ic" id="btnNaoRecebi"><i class="bi bi-x-circle"></i>${rec ? 'Não recebi' : 'Não paguei'}</button>${l.assinatura_id ? '' : `<button type="button" class="btn btn-outline-secondary btn-ic" data-acao="editarLancPendente" data-id="${lid}" title="Editar"><i class="bi bi-pencil"></i>Editar</button>`}${botoesPadrao(rec ? 'Recebi' : 'Paguei')}`;
  abrirJanela((rec ? 'Confirmar recebimento' : 'Confirmar pagamento') + ' – ' + l.descricao, corpo, rodape, () => {
    const f = document.querySelector('#janela form') || document, campo = f.querySelector('[name=valor]'), dif = $('#confDif'), box = $('#confPrevBox');
    const atual = () => { const v = r2(num(campo.value)), d = r2(v - l.valor);
      dif.innerHTML = !(v > 0) ? '' : Math.abs(d) < 0.005 ? '<i class="bi bi-check-circle text-success"></i> igual ao previsto' : `<i class="bi ${d > 0 ? 'bi-arrow-up-circle-fill text-success' : 'bi-arrow-down-circle-fill text-danger'}"></i> ${dinheiro(Math.abs(d))} ${d > 0 ? 'a mais' : 'a menos'} que o previsto`;
      box?.classList.toggle('d-none', !(v > 0) || Math.abs(d) < 0.005); };
    campo.addEventListener('input', atual); atual();
    if (rec) setTimeout(() => { campo.focus(); campo.select?.(); }, 350);
    $('#btnNaoRecebi').onclick = async () => {
      if (!confirm(rec ? (l.assinatura_id ? 'Marcar como não recebido? Ele sai dos lançamentos deste mês (o fixo continua para os próximos meses).' : 'Marcar como não recebido? A receita a receber será apagada.') : 'Marcar como não pago? Ele sai dos lançamentos deste mês.')) return;
      await DB.transacao(() => { DB.exec('DELETE FROM recebimentos WHERE lancamento_id=?', [lid]); excluirLancamentoBD(lid); });
      fecharJanela(); aviso('Removido deste mês.'); render();
    };
  }, async f => {
    const v = r2(num(f.valor.value)); if (!(v > 0)) { $('#erro').textContent = 'Informe o valor.'; return false; }
    if (f.data.value > HOJE) { $('#erro').textContent = 'A data não pode ser no futuro. Confirme quando acontecer.'; return false; }
    if (l.assinatura_id && f.atualizar_prev?.checked) await DB.transacao(() => DB.exec('UPDATE assinaturas SET valor=? WHERE id=?', [v, l.assinatura_id]));
    await confirmarLanc(lid, { valor: v, data: f.data.value || HOJE, conta_id: Number(f.conta_id.value) || l.conta_id, observacao: f.observacao.value.trim() || l.observacao });
  });
}
function blocoConfirmar() {
  const ps = pendentes(addDias(HOJE, 5)); if (!ps.length) return '';
  return `<section class="painel mb-3 painel-conf"><div class="d-flex align-items-center mb-2"><h2 class="mb-0"><i class="bi bi-hourglass-split me-1"></i>A confirmar</h2><span class="badge text-bg-warning ms-2">${ps.length}</span></div>
    ${ps.map(l => { const atras = l.data < HOJE, hoje = l.data === HOJE; return `<div class="linha">
      <div class="ic ${l.tipo === 'R' ? 'pos' : 'neg'}"><i class="bi ${l.tipo === 'R' ? 'bi-arrow-down-circle' : 'bi-arrow-up-circle'}"></i></div>
      <div class="meio clicavel" data-acao="confirmar" data-id="${l.id}"><div class="t">${esc(l.descricao)}</div><div class="mini">${atras ? '<span class="neg">desde ' + rotData(l.data) + '</span>' : hoje ? '<b>hoje</b>' : rotData(l.data)}${l.de_quem ? ' · de ' + esc(l.de_quem) : ''}${l.conta_nome ? ' · ' + esc(l.conta_nome) : ''}</div></div>
      <div class="text-end flex-none"><div class="fw-bold ${l.tipo === 'R' ? 'pos' : 'neg'}">${l.tipo === 'R' ? '+' : '−'} ${dinheiro(l.valor)}</div>
        ${l.data <= HOJE ? `<button class="btn btn-sm btn-outline-success mt-1" data-acao="confirmarRapido" data-id="${l.id}"><i class="bi bi-check2"></i>${l.tipo === 'R' ? 'Recebi' : 'Paguei'}</button>` : '<div class="mini">ainda não chegou</div>'}</div></div>`; }).join('')}
  </section>`;
}
const refFixo = a => [a.dia, a.dia_util, a.valor, a.conta_id, a.cartao_id, a.forma, a.periodo, a.mes, a.parcelas_ano, a.descricao, a.fonte].join('|');
function gerarAssinaturas() {
  DB.exec("UPDATE lancamentos SET forma='transferencia' WHERE forma='dinheiro' AND chave_importacao IS NOT NULL AND conta_id IN (SELECT id FROM contas WHERE tipo<>'Carteira')");
  DB.todos('SELECT id FROM recebimentos WHERE liquido>0 AND abs(bruto-inss-irrf-outros_desc-liquido)>=0.005').forEach(r => acertarHolerite(r.id));   // holerites que ficaram diferentes do que caiu
  DB.todos('SELECT DISTINCT l.assinatura_id id FROM lancamentos l LEFT JOIN assinaturas a ON a.id=l.assinatura_id WHERE l.pendente=1 AND l.assinatura_id IS NOT NULL AND (a.id IS NULL OR a.ativo=0)').forEach(x => removerPendentesFixo(x.id));   // sobras de fixos parados
  const as = DB.todos('SELECT * FROM assinaturas WHERE ativo=1');
  // fixo alterado (dia do vencimento, valor, conta…): o que ainda está "a confirmar" é refeito com os dados novos
  for (const a of as) {
    // além do "a confirmar": fixo no cartão deste mês em diante, se a fatura ainda não foi paga
    const doCartao = FORMAS_CARTAO.includes(a.forma) ? DB.todos("SELECT l.id, l.data, l.fixo_ref FROM lancamentos l WHERE l.assinatura_id=? AND l.pendente=0 AND l.data>=? AND NOT EXISTS (SELECT 1 FROM parcelas p JOIN pagamentos_fatura g ON g.cartao_id=p.cartao_id AND g.fatura=p.fatura WHERE p.lancamento_id=l.id)", [a.id, ym(HOJE) + '-01']) : [];
    [...DB.todos('SELECT id, data, fixo_ref FROM lancamentos WHERE assinatura_id=? AND pendente=1', [a.id]), ...doCartao].forEach(l => {
      let comp, velho;
      if (l.fixo_ref) { comp = l.fixo_ref.split('#')[0]; velho = l.fixo_ref.slice(comp.length + 1) !== refFixo(a); }
      else { comp = l.data.slice(0, 7); const d = dataRecorrente(a, comp); velho = d.slice(0, 7) === comp && d !== l.data; }
      if (!velho) return;
      DB.exec('DELETE FROM recebimentos WHERE lancamento_id=?', [l.id]); excluirLancamentoBD(l.id);
      DB.exec('DELETE FROM assinatura_meses WHERE assinatura_id=? AND competencia=?', [a.id, comp]);
    });
  }
  const mesAtual = ym(HOJE); let n = 0;
  for (const a of as) {
    if (a.forma === 'credito' && !DB.valor('SELECT COUNT(*) FROM cartoes WHERE id=? AND ativo=1', [a.cartao_id])) continue;
    let k = a.inicio, guarda = 0;
    for (; k <= mesAtual && guarda++ < 360; k = addM(k, 1)) {
      const p = parcelaDoMes(a, k);
      if (!p || DB.valor('SELECT COUNT(*) FROM assinatura_meses WHERE assinatura_id=? AND competencia=?', [a.id, k])) continue;
      const data = dataRecorrente(a, k);
      if (a.tipo === 'R') {
        const lid = inserirLancamento({ tipo: 'R', descricao: a.descricao + (a.fonte ? ' – ' + a.fonte : ''), valor: a.valor, data, categoria_id: a.categoria_id,
          forma: a.forma, conta_id: a.conta_id, cartao_id: null, parcelas: 1, juros_mes: 0, observacao: 'Lançado automaticamente (Salário e fixos)', bem_id: a.bem_id }, { assinatura_id: a.id });
        if (a.bruto > 0 || /sal[aá]rio|pr[oó]-labore/i.test(a.descricao)) {
          const h = resumoHolerite(a.bruto || a.valor, a.bruto > 0 ? holeriteDe(a) : []);
          DB.exec('INSERT INTO recebimentos(tipo,fonte,competencia,data,bruto,inss,irrf,outros_desc,liquido,conta_id,lancamento_id,assinatura_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
            ['Salário', a.fonte, k, data, r2((a.bruto || a.valor) + h.prov), h.inss, h.irrf, h.outros, a.valor, a.conta_id, lid, a.id]);
        }
      } else {
        const c = custoAssinatura(a, p.idx, p.n);
        const lid = inserirLancamento({
          tipo: 'D', descricao: a.descricao + (p.n > 1 ? ` (${p.idx + 1}/${p.n})` : ''), valor: c.base, data, categoria_id: a.categoria_id,
          forma: a.forma, conta_id: a.forma === 'credito' ? null : a.conta_id, cartao_id: a.forma === 'credito' ? a.cartao_id : null,
          parcelas: 1, juros_mes: 0, observacao: 'Lançado automaticamente (Salário e fixos)',
          moeda: p.n > 1 ? null : a.moeda, valor_moeda: p.n > 1 ? null : a.valor_moeda, cotacao: p.n > 1 ? null : a.cotacao,
          iof_pct: a.iof_pct, taxa_fixa: p.idx === 0 ? a.taxa_fixa : 0, bem_id: a.bem_id, tipo_gasto: a.tipo_gasto, para_quem: a.para_quem
        }, { assinatura_id: a.id });
        const rv = reembolsoDe(a, c.total);
        if (rv > 0) DB.exec("INSERT INTO reembolsos(lancamento_id, pessoa, valor, status) VALUES (?,?,?, 'pendente')", [lid, a.reemb_pessoa, rv]);
      }
      const ultimo = DB.valor('SELECT MAX(id) FROM lancamentos WHERE assinatura_id=?', [a.id]);
      if (ultimo && !FORMAS_CARTAO.includes(a.forma)) { DB.exec('UPDATE lancamentos SET pendente=1 WHERE id=?', [ultimo]); DB.exec('UPDATE parcelas SET pendente=1 WHERE lancamento_id=?', [ultimo]); }
      if (ultimo) DB.exec('UPDATE lancamentos SET fixo_ref=? WHERE id=?', [k + '#' + refFixo(a), ultimo]);
      DB.exec('INSERT INTO assinatura_meses(assinatura_id, competencia) VALUES (?,?)', [a.id, k]);
      n++;
    }
  }
  return n;
}
async function processarAssinaturas() {
  if (!DB.valor('SELECT COUNT(*) FROM assinaturas WHERE ativo=1')) return 0;
  let n = 0;
  await DB.transacao(() => { n = gerarAssinaturas(); });
  return n;
}
/* gastos fixos previstos num mês futuro (ainda não lançados) */
function assinaturasPrevistas(M) {
  if (M <= ym(HOJE)) return 0;
  return r2(DB.todos("SELECT * FROM assinaturas WHERE ativo=1 AND tipo='D'").reduce((s, a) => { const p = parcelaDoMes(a, M); return s + (p ? custoAssinatura(a, p.idx, p.n).total : 0); }, 0));
}

const TIPOS_RECEB = ['Salário', 'Hora extra', 'Comissão', 'Adicional / bonificação', 'PLR', '13º salário – 1ª parcela', '13º salário – 2ª parcela', 'Férias', 'Adiantamento', 'Outro'];
const catRecebimento = t => /13º|Férias/.test(t) ? '13º salário e férias' : t === 'Adiantamento' ? 'Adiantamento / vale' : t === 'Salário' ? 'Salário' : /Hora extra|Comissão/.test(t) ? 'Horas extras e comissões' : 'Renda extra';
const iconeReceb = t => t === 'Salário' ? 'bi-briefcase' : t === 'Hora extra' ? 'bi-clock-history' : t === 'Comissão' ? 'bi-graph-up-arrow' : /13º/.test(t) ? 'bi-gift' : t === 'Férias' ? 'bi-sun' : t === 'Adiantamento' ? 'bi-skip-forward' : 'bi-plus-circle';

/* ============================================================
   EMPRESAS / VÍNCULOS (CLT, servidor, estágio, PJ, MEI, autônomo)
   O salário e os benefícios de cada empresa viram fixos (assinaturas com empresa_id).
   ============================================================ */
const VINCULOS = { 'CLT': { ic: 'bi-briefcase', desc: 'Salário', hol: true, ben: true }, 'Servidor público': { ic: 'bi-bank2', desc: 'Salário', hol: true, ben: true },
  'Estágio': { ic: 'bi-mortarboard', desc: 'Bolsa estágio', hol: false, ben: true }, 'PJ': { ic: 'bi-file-earmark-text', desc: 'Nota fiscal PJ', hol: false, ben: false, pj: true },
  'MEI': { ic: 'bi-shop', desc: 'Retirada MEI', hol: false, ben: false, mei: true }, 'Autônomo': { ic: 'bi-person-workspace', desc: 'Renda autônomo', hol: false, ben: false } };
const empresas = () => DB.todos('SELECT * FROM empresas WHERE ativo=1 ORDER BY nome');
const empresa = id => DB.um('SELECT * FROM empresas WHERE id=?', [id]);
const salarioDaEmpresa = id => DB.um("SELECT * FROM assinaturas WHERE empresa_id=? AND tipo='R' AND (forma IS NULL OR forma<>'beneficio') ORDER BY ativo DESC, id LIMIT 1", [id]);
const beneficiosDaEmpresa = id => DB.todos("SELECT a.*, c.banco operadora, c.nome conta_nome FROM assinaturas a LEFT JOIN contas c ON c.id=a.conta_id WHERE a.empresa_id=? AND a.tipo='R' AND a.forma='beneficio' AND a.ativo=1 ORDER BY a.id", [id]);
const dasDaEmpresa = id => DB.um("SELECT * FROM assinaturas WHERE empresa_id=? AND tipo='D' AND tipo_gasto='DAS' ORDER BY ativo DESC, id LIMIT 1", [id]);
const brutoEmpresa = id => { const s = salarioDaEmpresa(id); return s ? (s.bruto || s.valor || 0) : 0; };
const USO_DESC = { 'Refeição': 'Vale-refeição', 'Alimentação': 'Vale-alimentação' };
const linhaBeneficio = (b = {}) => `<div class="parte item-ben ben-card" data-aid="${b.id || ''}" data-conta="${b.conta_id || ''}">
  <div class="ben-grade">
    <div class="ben-op"><label class="form-label">Operadora</label><select class="form-select" name="ben_op">${empresasBenef().map(o => `<option ${o === (b.operadora || 'Pluxee') ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div>
    <div class="ben-uso"><label class="form-label">Uso</label><select class="form-select" name="ben_uso">${[...USOS_BENEFICIO, 'Transporte'].map(u => `<option ${u === (b.uso || 'Refeição') ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
    <div class="ben-val"><label class="form-label">Valor por mês</label>${campoM('dinheiro', 'ben_valor', b.valor ?? '')}</div>
    <div class="ben-dia"><label class="form-label">Cai no dia</label><div class="ben-dia-g">${campoM('int', 'ben_dia', b.dia ?? 1, 'data-min="1" data-max="31" maxlength="2"')}<select class="form-select" name="ben_tipo_dia" title="Dia do mês ou dia útil"><option value="mes" ${b.id && b.dia_util ? '' : 'selected'}>do mês</option><option value="util" ${b.id && b.dia_util ? 'selected' : ''}>º dia útil</option></select></div></div>
    <div class="ben-rem"><button type="button" class="btn btn-outline-danger btn-sm rem-ben" aria-label="Remover benefício" title="Remover benefício"><i class="bi bi-trash"></i><span class="ben-rem-txt"> Remover</span></button></div>
  </div></div>`;
const planosDaEmpresa = id => DB.todos("SELECT * FROM planos_saude WHERE ativo=1 AND empresa_id=? AND (pagador='empresa' OR (pagador='eu' AND pagamento='folha')) ORDER BY tipo DESC", [id]);
const textoPagPlano = p => { const m = custoMeuPlano(p); if (p.pagador === 'empresa') return m > 0 ? `empresa paga ${p.valor > 0 ? dinheiro(r2(p.valor - m)) : 'parte'} · você ${dinheiro(m)}${p.pagamento === 'folha' ? ' no salário' : ''}` : 'pago pela empresa'; return p.pagamento === 'folha' ? 'desconto ' + dinheiro(m) + ' no salário' : dinheiro(m); };
const rotPlanoEmp = p => `${p.tipo === 'odonto' ? 'Odonto' : 'Plano'} ${p.operadora || ''} · ${textoPagPlano(p)}`;
function abrirEmpresa(id, padrao = {}) {
  const e = id ? empresa(id) : Object.assign({ nome: '', cnpj: '', cargo: '', jornada: 220, vinculo: 'CLT', imposto_pct: null }, padrao);
  const sal = id ? salarioDaEmpresa(id) : null, das = id ? dasDaEmpresa(id) : null;
  const bens_ = id ? beneficiosDaEmpresa(id).map(b => ({ ...b, uso: (Object.entries(USO_DESC).find(([, d]) => b.descricao.startsWith(d)) || [])[0] || (b.descricao.replace(/^Benefício\s*/, '') || 'Refeição') })) : [];
  const hol = sal ? holeriteDe(sal) : [{ t: 'D', nome: 'INSS', valor: '' }, { t: 'D', nome: 'IRRF', valor: '' }];
  const contaSal = sal?.conta_id || (contas().find(x => x.tipo === 'Conta salário') || contas().find(x => x.tipo !== 'Carteira' && x.tipo !== 'Benefício') || {}).id;
  const emDin = sal ? conta(sal.conta_id)?.tipo === 'Carteira' : false;
  const corpo = `<div class="row g-3">
    <div class="col-12"><label class="form-label">Vínculo</label><div class="seg w-100 seg-vinc" role="group">${Object.keys(VINCULOS).map(v => `<button type="button" class="seg-btn flex-fill ${v === e.vinculo ? 'ativo' : ''}" data-vinc="${v}"><i class="bi ${VINCULOS[v].ic} me-1"></i>${v === 'Servidor público' ? 'Servidor' : v}</button>`).join('')}</div><input type="hidden" name="vinculo" value="${esc(e.vinculo)}"></div>
    <div class="col-sm-7"><label class="form-label lbl-emp">Empresa</label><input class="form-control" name="nome" maxlength="60" value="${esc(e.nome)}" placeholder="Nome da empresa"></div>
    <div class="col-sm-5" data-v="CLT|Servidor público|Estágio|PJ|MEI|Autônomo">${(() => { const ehCpf = String(e.cnpj || '').replace(/\D/g, '').length === 11; return `<label class="form-label"><span class="lbl-doc">${ehCpf ? 'CPF do empregador' : 'CNPJ'}</span></label>
      <span class="seg seg-mini f-tipodoc w-100 mb-2" role="group"><input type="radio" class="btn-check" name="tipo_doc" id="tdCnpj" value="cnpj" ${ehCpf ? '' : 'checked'}><label class="btn" for="tdCnpj">CNPJ</label><input type="radio" class="btn-check" name="tipo_doc" id="tdCpf" value="cpf" ${ehCpf ? 'checked' : ''}><label class="btn" for="tdCpf">CPF</label></span>
      <div class="f-doc-cnpj ${ehCpf ? 'd-none' : ''}">${campoM('cnpj', 'cnpj', ehCpf ? '' : e.cnpj || '')}</div><div class="f-doc-cpf ${ehCpf ? '' : 'd-none'}">${campoM('cpf', 'cpf_emp', ehCpf ? e.cnpj : '')}</div>
      <div class="mini mt-1 f-doc-dica">${ehCpf ? 'Empregador pessoa física (ex.: cartório, doméstico, profissional autônomo).' : ''}</div>`; })()}</div>
    <div class="col-sm-7"><label class="form-label lbl-cargo">Cargo</label><input class="form-control" name="cargo" maxlength="60" value="${esc(e.cargo || '')}"></div>
    <div class="col-sm-5" data-v="CLT|Servidor público|Estágio"><label class="form-label">Jornada (horas/mês)</label>${campoM('int', 'jornada', e.jornada || 220, 'maxlength="3"')}</div>

    <div class="col-12"><div class="painel"><div class="fw-semibold mb-2"><i class="bi bi-cash-stack me-1"></i><span class="tit-renda">Salário</span></div><div class="row g-2">
      <div class="col-sm-6"><label class="form-label lbl-bruto">Salário bruto</label>${campoM('dinheiro', 'bruto', sal ? (sal.bruto || (VINCULOS[e.vinculo]?.hol ? '' : sal.valor)) : '')}</div>
      <div class="col-sm-6" data-v="PJ"><label class="form-label">Impostos sobre a nota (%)</label>${campoM('pct', 'imposto_pct', e.imposto_pct ?? 6)}</div>
      <div class="col-12" data-v="CLT|Servidor público"><div class="fw-semibold small mb-1">Proventos fixos (somam)</div><div id="holP"></div>
        <button type="button" class="btn btn-sm btn-outline-success mb-3" data-add="P"><i class="bi bi-plus-lg"></i> Provento</button>
        <div class="fw-semibold small mb-1">Descontos fixos (subtraem)</div><div id="holD"></div>
        <button type="button" class="btn btn-sm btn-outline-danger" data-add="D"><i class="bi bi-plus-lg"></i> Desconto</button>
        <datalist id="listaProv"><option value="Adicional noturno"><option value="Insalubridade"><option value="Periculosidade"><option value="Gratificação"></datalist>
        <datalist id="listaDesc"><option value="INSS"><option value="IRRF"><option value="Plano de saúde"><option value="Plano odontológico"><option value="Vale-transporte"><option value="Contribuição sindical"></datalist></div>
      <div class="col-12"><div class="previa" id="resEmp"></div></div>
      <div class="col-12"><label class="form-label d-block">Como recebe</label><div class="btn-group seg-check w-100" role="group">
        <input type="radio" class="btn-check" name="como" id="empDin" value="dinheiro" ${emDin ? 'checked' : ''}><label class="btn btn-outline-dark" for="empDin"><i class="bi bi-cash-coin me-1"></i>Em dinheiro</label>
        <input type="radio" class="btn-check" name="como" id="empConta" value="conta" ${emDin ? '' : 'checked'}><label class="btn btn-outline-dark" for="empConta"><i class="bi bi-bank me-1"></i>Em conta</label></div></div>
      <div class="col-12 f-conta-emp"><label class="form-label">Recebe na conta</label><select class="form-select" name="conta_id">${opcoesContas(emDin ? '' : contaSal, x => x.tipo !== 'Benefício' && x.tipo !== 'Carteira')}</select></div>
      <div class="col-6"><label class="form-label">Quando recebe</label><select class="form-select" name="dia_util"><option value="1" ${!sal || sal.dia_util ? 'selected' : ''}>Nº dia útil</option><option value="0" ${sal && !sal.dia_util ? 'selected' : ''}>Dia fixo</option></select></div>
      <div class="col-6"><label class="form-label lbl-dia">Qual dia útil</label>${campoM('int', 'dia', sal?.dia || 5, 'data-min="1" data-max="31" maxlength="2"')}</div>
    </div></div></div>

    <div class="col-12" data-v="MEI"><div class="painel"><div class="fw-semibold mb-2"><i class="bi bi-receipt me-1"></i>DAS do MEI</div><div class="row g-2">
      <div class="col-6"><label class="form-label">Valor mensal</label>${campoM('dinheiro', 'das_valor', das?.valor ?? '')}</div>
      <div class="col-6"><label class="form-label">Vence todo dia</label>${campoM('int', 'das_dia', das?.dia || 20, 'data-min="1" data-max="31" maxlength="2"')}</div>
      <div class="col-12"><label class="form-label">Pago com a conta</label><select class="form-select" name="das_conta">${opcoesContas(das?.conta_id || contaSal, x => x.tipo !== 'Benefício')}</select></div></div></div></div>

    ${id ? `<div class="col-12" data-v="CLT|Servidor público|Estágio|PJ"><div class="painel"><div class="d-flex align-items-center mb-2"><div class="fw-semibold"><i class="bi bi-shield-plus me-1"></i>Planos de saúde / odonto</div>
      <button type="button" class="btn btn-sm btn-outline-secondary ms-auto" data-acao="planoDaEmpresa" data-id="${id}"><i class="bi bi-plus-lg"></i>Plano</button></div>
      ${planosDaEmpresa(id).map(p => `<div class="linha clicavel" data-acao="editarPlano" data-id="${p.id}"><div class="ic"><i class="bi ${p.tipo === 'odonto' ? 'bi-emoji-smile' : 'bi-shield-plus'}"></i></div><div class="meio"><div class="t">${esc(nomePlano(p))}</div><div class="mini">${textoPagPlano(p)[0].toUpperCase() + textoPagPlano(p).slice(1)}</div></div><i class="bi bi-chevron-right text-secondary"></i></div>`).join('') || '<div class="mini">Nenhum plano ligado a esta empresa.</div>'}</div></div>` : ''}
    <div class="col-12" data-v="CLT|Servidor público|Estágio"><div class="painel"><div class="d-flex align-items-center mb-2"><div class="fw-semibold"><i class="bi bi-basket2 me-1"></i>Benefícios (VR, VA…)</div>
      <button type="button" class="btn btn-sm btn-outline-secondary ms-auto" id="addBen"><i class="bi bi-plus-lg"></i>Benefício</button></div>
      <div id="listaBen">${bens_.map(linhaBeneficio).join('')}</div><div class="mini" id="semBen">${bens_.length ? '' : 'Nenhum benefício.'}</div></div></div>
  </div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${id ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i>Excluir</button>' + btnArquivar('empresas', id) : ''}${botoesPadrao('Salvar')}`;
  const lerHol = f => [...f.querySelectorAll('.item-hol')].map(r => ({ t: r.dataset.t, nome: r.querySelector('[name=hol_nome]').value.trim(), valor: r2(num(r.querySelector('[name=hol_valor]').value)) })).filter(i => i.nome || i.valor);
  const liquidoDe = f => { const v = f.vinculo.value, cfg_ = VINCULOS[v], bruto = r2(num(f.bruto.value));
    if (cfg_.hol) return { bruto, ...resumoHolerite(bruto, lerHol(f)) };
    if (cfg_.pj) { const imp = r2(bruto * num(f.imposto_pct.value) / 100); return { bruto, liquido: r2(bruto - imp), imp }; }
    return { bruto, liquido: bruto }; };
  abrirJanela(id ? 'Editar empresa – ' + e.nome : 'Nova empresa', corpo, rodape, f => {
    $('#holP').innerHTML = hol.filter(i => i.t === 'P').map(i => linhaHolerite('P', i)).join('');
    $('#holD').innerHTML = hol.filter(i => i.t === 'D').map(i => linhaHolerite('D', i)).join('');
    f.addEventListener('click', ev => {
      const ad = ev.target.closest('[data-add]'); if (ad) { $('#hol' + ad.dataset.add).insertAdjacentHTML('beforeend', linhaHolerite(ad.dataset.add)); at(); }
      const rm = ev.target.closest('.rem-hol'); if (rm) { rm.closest('.item-hol').remove(); at(); }
      const rb = ev.target.closest('.rem-ben'); if (rb) { rb.closest('.item-ben').remove(); at(); }
      const vb = ev.target.closest('[data-vinc]'); if (vb) { f.vinculo.value = vb.dataset.vinc; f.querySelectorAll('[data-vinc]').forEach(x => x.classList.toggle('ativo', x === vb)); at(); }
    });
    $('#addBen').onclick = () => { $('#listaBen').insertAdjacentHTML('beforeend', linhaBeneficio()); at(); };
    const at = () => {
      const v = f.vinculo.value, c = VINCULOS[v];
      f.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('d-none', !x.dataset.v.split('|').includes(v)));
      f.querySelector('.lbl-emp').textContent = v === 'MEI' ? 'Nome do MEI / nome fantasia' : v === 'Autônomo' ? 'Atividade / cliente principal' : v === 'Servidor público' ? 'Órgão' : 'Empresa';
      f.querySelector('.lbl-cargo').textContent = ['MEI', 'Autônomo', 'PJ'].includes(v) ? 'Atividade' : 'Cargo';
      f.querySelector('.tit-renda').textContent = v === 'Estágio' ? 'Bolsa' : v === 'PJ' ? 'Nota fiscal mensal' : v === 'MEI' ? 'Retirada mensal (pró-labore)' : v === 'Autônomo' ? 'Renda média mensal' : 'Salário';
      f.querySelector('.lbl-bruto').textContent = v === 'Estágio' ? 'Valor da bolsa' : v === 'PJ' ? 'Valor da nota' : v === 'MEI' ? 'Quanto retira por mês' : v === 'Autônomo' ? 'Quanto recebe por mês (opcional)' : 'Salário bruto';
      const util = f.dia_util.value === '1'; f.querySelector('.lbl-dia').textContent = util ? 'Qual dia útil' : 'Dia';
      f.querySelector('.f-conta-emp').classList.toggle('d-none', f.elements.como.value === 'dinheiro');
      const L = liquidoDe(f);
      $('#resEmp').innerHTML = L.bruto > 0 ? (c.hol ? `Bruto ${dinheiro(L.bruto)}${L.prov ? ' + ' + dinheiro(L.prov) : ''} − descontos ${dinheiro(L.desc)} = <b class="pos">líquido ${dinheiro(L.liquido)}</b>${num(f.jornada.value) > 0 ? ` · hora ${dinheiro(r2(L.bruto / num(f.jornada.value)))}` : ''}`
        : c.pj ? `Nota ${dinheiro(L.bruto)} − impostos ${dinheiro(L.imp)} = <b class="pos">líquido ${dinheiro(L.liquido)}</b>` : `<b class="pos">${dinheiro(L.liquido)}</b> por mês`) : '<span class="mini">Informe o valor.</span>';
      $('#semBen').textContent = f.querySelectorAll('.item-ben').length ? '' : 'Nenhum benefício.';
      // CNPJ ou CPF do empregador (PJ e MEI só com CNPJ)
      const soCnpj = ['PJ', 'MEI'].includes(v); if (soCnpj) f.querySelector('#tdCnpj').checked = true;
      f.querySelector('#tdCpf').disabled = soCnpj;
      const ehCpf = f.querySelector('[name=tipo_doc]:checked').value === 'cpf';
      f.querySelector('.f-doc-cnpj').classList.toggle('d-none', ehCpf); f.querySelector('.f-doc-cpf').classList.toggle('d-none', !ehCpf);
      f.querySelector('.lbl-doc').textContent = ehCpf ? 'CPF do empregador' : 'CNPJ';
      f.querySelector('.f-doc-dica').textContent = ehCpf ? 'Empregador pessoa física (ex.: cartório, doméstico, profissional autônomo).' : '';
    };
    aoMudar(at); at();
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      if (!confirm(`Excluir “${e.nome}”? O salário e os benefícios dela param de ser lançados e o que estava “a confirmar” some. O que você já confirmou continua.`)) return;
      await DB.transacao(() => excluirEmpresaBD(id));
      fecharJanela(); aviso('Empresa excluída.'); render();
    };
  }, async f => {
    const v = f.vinculo.value, c = VINCULOS[v], nome = f.nome.value.trim(), L = liquidoDe(f);
    if (!nome) { $('#erro').textContent = 'Informe o nome.'; f.nome.focus(); return false; }
    if (DB.valor('SELECT COUNT(*) FROM empresas WHERE lower(nome)=lower(?) AND id<>?', [nome, id || 0])) { $('#erro').textContent = 'Já existe uma empresa com esse nome.'; return false; }
    const ehCpf = f.querySelector('[name=tipo_doc]:checked')?.value === 'cpf';
    const docNum = (ehCpf ? f.cpf_emp.value : f.cnpj.value).replace(/\D/g, ''), docFmt = docNum ? (ehCpf ? f.cpf_emp.value : f.cnpj.value) : null;
    if (ehCpf && ['PJ', 'MEI'].includes(v)) { $('#erro').textContent = v + ' precisa de CNPJ.'; return false; }
    if (docNum && !ehCpf && !cnpjValido(docNum)) { $('#erro').textContent = docNum.length !== 14 ? 'CNPJ incompleto (14 números).' : 'CNPJ inválido: confira os números.'; return false; }
    if (docNum && ehCpf && !cpfValido(docNum)) { $('#erro').textContent = docNum.length !== 11 ? 'CPF incompleto (11 números).' : 'CPF inválido: confira os números.'; return false; }
    const cnpj = docNum;
    if (L.bruto > 0 && L.liquido <= 0) { $('#erro').textContent = 'Os descontos são maiores que o valor.'; return false; }
    const emDinheiro = f.elements.como.value === 'dinheiro';
    let contaId = emDinheiro ? null : Number(f.conta_id.value) || null;
    if (L.bruto > 0 && !emDinheiro && !contaId) { $('#erro').textContent = 'Escolha a conta onde recebe.'; return false; }
    const dia = Math.min(31, Math.max(1, int(f.dia.value) || 1)), diaUtil = f.dia_util.value === '1' ? 1 : 0;
    if (diaUtil && dia > 23) { $('#erro').textContent = 'Um mês tem no máximo 23 dias úteis.'; return false; }
    const bensF = c.ben ? [...f.querySelectorAll('.item-ben')].map(r => ({ aid: Number(r.dataset.aid) || null, conta: Number(r.dataset.conta) || null, op: r.querySelector('[name=ben_op]').value, uso: r.querySelector('[name=ben_uso]').value, valor: r2(num(r.querySelector('[name=ben_valor]').value)), util: r.querySelector('[name=ben_tipo_dia]').value === 'util', dia: Math.min(r.querySelector('[name=ben_tipo_dia]').value === 'util' ? 23 : 31, Math.max(1, int(r.querySelector('[name=ben_dia]').value) || 1)) })).filter(b => b.valor > 0) : [];
    let eid = id;
    await DB.transacao(() => {
      const pe = [nome, docFmt, f.cargo.value.trim() || null, int(f.jornada.value) || 220, v, c.pj ? num(f.imposto_pct.value) : null];
      if (id) DB.exec('UPDATE empresas SET nome=?, cnpj=?, cargo=?, jornada=?, vinculo=?, imposto_pct=? WHERE id=?', [...pe, id]);
      else eid = DB.exec('INSERT INTO empresas(nome, cnpj, cargo, jornada, vinculo, imposto_pct) VALUES (?,?,?,?,?,?)', pe);
      if (emDinheiro) contaId = DB.valor("SELECT id FROM contas WHERE tipo='Carteira' AND ativo=1 ORDER BY id") || DB.exec("INSERT INTO contas(nome,tipo,saldo_inicial) VALUES ('Carteira','Carteira',0)");
      const upsert = (ex, d) => { const cols = Object.keys(d); if (ex) DB.exec(`UPDATE assinaturas SET ${cols.map(k => k + '=?').join(',')} WHERE id=?`, [...cols.map(k => d[k]), ex]); else DB.exec(`INSERT INTO assinaturas(${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map(k => d[k])); };
      // salário / bolsa / nota / retirada
      const salEx = id ? salarioDaEmpresa(id) : null;
      if (L.bruto > 0) {
        const ct = conta(contaId);
        upsert(salEx?.id, { tipo: 'R', descricao: c.desc, fonte: nome, valor: L.liquido, bruto: c.hol || c.pj ? L.bruto : null,
          holerite: c.hol ? JSON.stringify(lerHol(f)) : c.pj ? JSON.stringify([{ t: 'D', nome: `Impostos (${fmtMasc('pct', num(f.imposto_pct.value))})`, valor: L.imp }]) : null,
          forma: ct && ct.tipo === 'Carteira' ? 'dinheiro' : 'transferencia', conta_id: contaId, dia, dia_util: diaUtil, categoria_id: catId(v === 'MEI' || v === 'Autônomo' || v === 'PJ' ? 'Renda extra' : 'Salário') || catId('Salário'),
          inicio: salEx?.inicio || ym(HOJE), ativo: 1, periodo: 'mensal', empresa_id: eid });
      } else if (salEx) DB.exec('UPDATE assinaturas SET ativo=0 WHERE id=?', [salEx.id]);
      // DAS do MEI
      const dasEx = id ? dasDaEmpresa(id) : null, dasV = c.mei ? r2(num(f.das_valor.value)) : 0;
      if (dasV > 0) upsert(dasEx?.id, { tipo: 'D', descricao: `DAS MEI – ${nome}`, valor: dasV, forma: 'debito', conta_id: Number(f.das_conta.value) || contaId, dia: Math.min(31, Math.max(1, int(f.das_dia.value) || 20)), dia_util: 0,
        categoria_id: catId('Impostos e taxas'), inicio: dasEx?.inicio || ym(HOJE), ativo: 1, periodo: 'mensal', empresa_id: eid, tipo_gasto: 'DAS' });
      else if (dasEx) DB.exec('UPDATE assinaturas SET ativo=0 WHERE id=?', [dasEx.id]);
      // benefícios: cada um tem o seu cartão (conta tipo Benefício), criado sozinho se não existir
      const manter = new Set();
      bensF.forEach(b => {
        let cid = b.conta;
        const ctAtual = cid ? conta(cid) : null;
        if (!ctAtual || normTxt(ctAtual.banco || '') !== normTxt(b.op) || !normTxt(ctAtual.nome).includes(normTxt(b.uso))) {
          cid = DB.valor("SELECT id FROM contas WHERE tipo='Benefício' AND ativo=1 AND lower(banco)=lower(?) AND lower(nome) LIKE ? ORDER BY id", [b.op, '%' + b.uso.toLowerCase() + '%'])
            || DB.exec("INSERT INTO contas(nome, banco, tipo, saldo_inicial) VALUES (?,?,'Benefício',0)", [`${b.op} ${b.uso}`, b.op]);
        }
        registrarExtra('empresas_extra', b.op, EMPRESAS_BENEFICIO);
        DB.exec("UPDATE contas SET benef_pagador='empresa', benef_empresa_id=? WHERE id=?", [eid, cid]); // o cartão fica ligado à empresa
        const d = { tipo: 'R', descricao: USO_DESC[b.uso] || 'Benefício ' + b.uso, fonte: nome, valor: b.valor, forma: 'beneficio', conta_id: cid, dia: b.dia, dia_util: b.util ? 1 : 0,
          categoria_id: catId('Benefícios (VR/VA)'), ativo: 1, periodo: 'mensal', empresa_id: eid };
        if (b.aid) { upsert(b.aid, d); manter.add(b.aid); }
        else { d.inicio = ym(HOJE); upsert(null, d); manter.add(DB.valor('SELECT MAX(id) FROM assinaturas')); }
      });
      DB.todos("SELECT id FROM assinaturas WHERE empresa_id=? AND forma='beneficio' AND ativo=1", [eid]).forEach(x => { if (!manter.has(x.id)) { removerPendentesFixo(x.id); DB.exec('UPDATE assinaturas SET ativo=0 WHERE id=?', [x.id]); } });
      gerarAssinaturas();
    });
    aviso(id ? 'Empresa salva.' : 'Empresa cadastrada. Salário e benefícios já entram sozinhos todo mês.');
  });
}
function blocoEmpresas() {
  const es = empresas();
  return `<section class="painel mb-3">
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2"><h2 class="mb-0"><i class="bi bi-buildings me-1"></i>Empresas e vínculos</h2>
      <button class="btn btn-success btn-sm" data-acao="novaEmpresa"><i class="bi bi-plus-lg"></i>Empresa</button></div>
    ${es.length ? `<div class="row g-2">${es.map(e => { const s = salarioDaEmpresa(e.id), bs = beneficiosDaEmpresa(e.id), das = dasDaEmpresa(e.id), c = VINCULOS[e.vinculo] || VINCULOS.CLT;
      return `<div class="col-md-6"><div class="emp-card clicavel" data-acao="editarEmpresa" data-id="${e.id}">
        <div class="d-flex align-items-center gap-2"><span class="emp-ic"><i class="bi ${c.ic}"></i></span><div class="flex-grow-1 min-w-0"><div class="t text-truncate">${esc(e.nome)}</div><div class="mini">${esc(e.vinculo)}${e.cargo ? ' · ' + esc(e.cargo) : ''}</div></div>
          <div class="text-end"><div class="fw-bold pos">${s && s.ativo ? '+ ' + dinheiro(s.valor) : '—'}</div><div class="mini">${s && s.ativo ? (s.dia_util ? s.dia + 'º dia útil' : 'dia ' + s.dia) + (conta(s.conta_id)?.tipo === 'Carteira' ? ' · em dinheiro' : '') : ''}</div></div></div>
        ${bs.length || (das && das.ativo) || planosDaEmpresa(e.id).length ? `<div class="d-flex flex-wrap gap-1 mt-2">${bs.map(b => `<span class="chip-ben">${b.operadora ? seloBanco(b.operadora, 18) : ''}${esc(b.descricao)} ${dinheiro(b.valor)}</span>`).join('')}${planosDaEmpresa(e.id).map(p => `<span class="chip-ben saude"><i class="bi ${p.tipo === 'odonto' ? 'bi-emoji-smile' : 'bi-shield-plus'}"></i>${esc(rotPlanoEmp(p))}</span>`).join('')}${das && das.ativo ? `<span class="chip-ben neg"><i class="bi bi-receipt"></i>DAS ${dinheiro(das.valor)}</span>` : ''}</div>` : ''}
      </div></div>`; }).join('')}</div>` : '<p class="mini mb-0 vazio-p">Cadastre onde você trabalha (CLT, estágio, PJ, MEI…). O salário e os benefícios passam a entrar sozinhos.</p>'}
  </section>`;
}
function telaAssinaturas() {
  const todos = DB.todos(`SELECT a.*, c.nome cat_nome, cr.nome cartao_nome, ct.nome conta_nome, ct.banco conta_banco, ct.tipo conta_tipo, b.nome bem_nome FROM assinaturas a
    LEFT JOIN categorias c ON c.id=a.categoria_id LEFT JOIN cartoes cr ON cr.id=a.cartao_id LEFT JOIN contas ct ON ct.id=a.conta_id LEFT JOIN bens b ON b.id=a.bem_id
    WHERE a.arquivo_ref IS NULL ORDER BY a.ativo DESC, a.descricao`);
  const rendas = todos.filter(a => a.tipo === 'R' && a.conta_tipo !== 'Benefício'), vales = todos.filter(a => a.tipo === 'R' && a.conta_tipo === 'Benefício'), gastos = todos.filter(a => a.tipo !== 'R');
  const ativos = x => x.filter(a => a.ativo);
  const rendasOutras = rendas.filter(a => !a.empresa_id);
  const renda = r2(ativos(rendas).reduce((s, a) => s + a.valor, 0));
  const fixos = r2(ativos(gastos).reduce((s, a) => s + custoMensal(a).total, 0));
  const reemb = r2(ativos(gastos).reduce((s, a) => s + (a.reemb_pessoa ? (a.reemb_valor > 0 ? a.reemb_valor : custoMensal(a).total) : 0), 0));
  const ano = HOJE.slice(0, 4);   // telas do ano: sempre o ano de hoje
  const recs = DB.todos('SELECT r.*, c.nome conta_nome, (SELECT pendente FROM lancamentos l WHERE l.id=r.lancamento_id) pend FROM recebimentos r LEFT JOIN contas c ON c.id=r.conta_id WHERE substr(r.competencia,1,4)=? ORDER BY r.competencia DESC, r.data DESC, r.id DESC', [ano]);
  const tot = k => r2(recs.reduce((s, r) => s + (r[k] || 0), 0));
  const adiant = r2(recs.filter(r => r.tipo === 'Adiantamento').reduce((s, r) => s + r.liquido, 0));
  const nomeForma = { credito: 'Cartão', debito: 'Débito', pix: 'Pix', transferencia: 'Boleto / transferência', beneficio: 'Benefício' };
  const quando = a => a.periodo === 'anual' ? `Anual · ${MESES[(a.mes || 1) - 1]}${a.parcelas_ano > 1 ? ` em ${a.parcelas_ano}x` : ' (à vista)'} · dia ${a.dia}` : a.dia_util ? `${a.dia}º dia útil` : `Todo dia ${a.dia}`;
  const ondeRecebe = a => a.conta_tipo === 'Carteira' ? 'em dinheiro' : a.conta_nome ? 'na ' + esc(a.conta_nome) + (a.conta_banco && !normTxt(a.conta_nome).includes(normTxt(a.conta_banco)) ? ' (' + esc(a.conta_banco) + ')' : '') : 'conta não definida';
  const benefs = contas().filter(a => a.tipo === 'Benefício');
  return `<div class="mb-3"><h1 class="h4 fw-bold mb-0">Salário, recebimentos e fixos</h1>
    <div class="mini">Salário, vales e gastos fixos são lançados sozinhos na data escolhida.</div></div>
  <div class="row g-3 mb-3">
    <div class="col-6 col-md-3"><div class="kpi"><span>Renda fixa líquida/mês</span><b class="pos">${dinheiro(renda)}</b></div></div>
    <div class="col-6 col-md-3"><div class="kpi"><span>Gastos fixos/mês</span><b class="neg">${dinheiro(fixos)}</b></div></div>
    <div class="col-6 col-md-3"><div class="kpi"><span>Reembolsos a receber/mês</span><b>${dinheiro(reemb)}</b></div></div>
    <div class="col-6 col-md-3"><div class="kpi" title="Renda − gastos fixos + reembolsos"><span>Sobra por mês</span><b class="${renda - fixos + reemb < 0 ? 'neg' : ''}">${dinheiro(renda - fixos + reemb)}</b></div></div>
  </div>

  ${blocoEmpresas()}
  <section class="painel mb-3">
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2"><h2 class="mb-0"><i class="bi bi-briefcase me-1"></i>Outras rendas fixas</h2>
      <button class="btn btn-outline-success btn-sm" data-acao="novoSalario"><i class="bi bi-plus-lg me-1"></i>Outra renda</button></div>
    ${rendasOutras.length ? rendasOutras.map(a => { const h = resumoHolerite(a.bruto, holeriteDe(a)); return `<div class="linha clicavel ${a.ativo ? '' : 'opacity-50'}" data-acao="editarAssinatura" data-id="${a.id}">
      <div class="ic"><i class="bi ${a.conta_tipo === 'Carteira' ? 'bi-cash-coin' : 'bi-bank'}"></i></div>
      <div class="meio"><div class="t">${esc(a.descricao)}${a.fonte ? ' – ' + esc(a.fonte) : ''} ${a.ativo ? '' : '<span class="status st-vazia">Pausado</span>'}</div>
        <div class="mini">${quando(a)} · recebe ${ondeRecebe(a)}${a.bruto > 0 ? `<br>Bruto ${dinheiro(a.bruto)}${h.prov ? ' + proventos ' + dinheiro(h.prov) : ''} − INSS ${dinheiro(h.inss)} − IRRF ${dinheiro(h.irrf)}${h.outros ? ' − outros ' + dinheiro(h.outros) : ''}` : ''}</div></div>
      <div class="valor fw-bold pos">+ ${dinheiro(a.valor)}<div class="mini">líquido</div></div></div>`; }).join('')
      : '<p class="mini mb-0">Aposentadoria, pensão, aluguel recebido… (salários ficam em Empresas).</p>'}
  </section>

  <section class="painel mb-3">
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2"><h2 class="mb-0"><i class="bi bi-cash-stack me-1"></i>Recebimentos de ${ano}</h2>
      <button class="btn btn-success btn-sm" data-acao="escolherRecebimento"><i class="bi bi-plus-lg"></i> Recebimento</button></div>
    ${recs.length ? `<div class="row g-2 mb-3">
      <div class="col-4"><div class="kpi kpi-ic" style="--kc:#3d9bd6"><span>Bruto no ano</span><b>${dinheiro(tot('bruto'))}</b></div></div>
      <div class="col-4"><div class="kpi kpi-ic" style="--kc:var(--mf-neg)"><span>Descontos</span><b class="neg">${dinheiro(r2(tot('inss') + tot('irrf') + tot('outros_desc')))}</b></div></div>
      <div class="col-4"><div class="kpi kpi-ic" style="--kc:var(--mf-pos)"><span>Líquido</span><b class="pos">${dinheiro(tot('liquido'))}</b></div></div></div>
    <div class="table-responsive tabela-bonita"><table class="table table-sm align-middle stack tabela-num mb-0">
      <thead><tr><th>Mês</th><th>Tipo</th><th class="text-end">Bruto</th><th class="text-end">INSS</th><th class="text-end">IRRF</th><th class="text-end">Outros desc.</th><th class="text-end">Líquido</th></tr></thead>
      <tbody>${recs.map(r => `<tr class="clicavel ${r.pend ? 'pendente' : ''}" data-acao="${r.pend ? 'confirmar' : 'editarRecebimento'}" data-id="${r.pend ? r.lancamento_id : r.id}"><td>${rotMes(r.competencia)}</td><td><span class="d-inline-flex align-items-center gap-1 flex-wrap"><i class="bi ${iconeReceb(r.tipo)} me-1"></i>${esc(r.tipo)}${r.pend ? ' <span class="status st-pend">A confirmar</span>' : ''}${r.horas ? ` <span class="mini">(${fmtMasc('n2', r.horas)} h)</span>` : ''}</span></td>
        <td class="text-end">${dinheiro(r.bruto)}</td><td class="text-end">${dinheiro(r.inss)}</td><td class="text-end">${dinheiro(r.irrf)}</td><td class="text-end">${dinheiro(r.outros_desc)}</td><td class="text-end fw-semibold pos">${dinheiro(r.liquido)}</td></tr>`).join('')}</tbody>
      <tfoot><tr class="fw-bold"><td colspan="2">Total do ano</td><td class="text-end">${dinheiro(tot('bruto'))}</td><td class="text-end">${dinheiro(tot('inss'))}</td><td class="text-end">${dinheiro(tot('irrf'))}</td><td class="text-end">${dinheiro(tot('outros_desc'))}</td><td class="text-end pos">${dinheiro(tot('liquido'))}</td></tr></tfoot>
    </table></div>
    <div class="nota-rodape mt-2"><span><i class="bi bi-skip-forward"></i> Adiantamentos em ${ano}: <b>${dinheiro(adiant)}</b></span><span><i class="bi bi-file-earmark-text"></i> Bruto, INSS e IRRF servem para o Imposto de Renda</span></div>`
      : `<div class="vazio-bonito"><i class="bi bi-cash-stack"></i><div>Nenhum recebimento em ${ano}. O salário aparece aqui sozinho; o resto você lança em <b>+ Recebimento</b>.</div></div>`}
  </section>

  <section class="painel mb-3">
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3"><h2 class="mb-0"><i class="bi bi-basket2 me-1"></i>VR e VA</h2>
      <div class="d-flex gap-2">${benefs.length ? '<button class="btn btn-success btn-sm" data-acao="novaRecargaVale"><i class="bi bi-plus-lg"></i> Recarga</button>' : ''}<button class="btn btn-outline-dark btn-sm" data-acao="novoCartaoBeneficio"><i class="bi bi-credit-card-2-front"></i> Cartão</button></div></div>
    ${benefs.length ? `<div class="row g-3">${benefs.map(b => { const rec = vales.filter(v => v.conta_id === b.id), sb = saldoConta(b.id), V_ = VALES[valeDe(b)]; return `<div class="col-md-6"><div class="vale-card clicavel" style="--vc:${V_.cor}" data-acao="editarConta" data-id="${b.id}">
      <div class="d-flex align-items-center gap-2"><span class="vale-ic"><i class="bi ${V_.ic}"></i></span><div class="flex-grow-1 min-w-0"><div class="vale-tipo">${V_.rot}</div><div class="fw-semibold text-truncate">${esc(b.nome)}</div></div>
        <div class="text-end"><div class="vale-saldo ${sb < 0 ? 'neg' : ''}">${dinheiro(sb)}</div><div class="mini">saldo</div></div></div>
      <div class="vale-info"><span><i class="bi ${b.benef_pagador === 'outro' ? 'bi-people' : b.benef_pagador === 'eu' ? 'bi-person' : 'bi-building'}"></i> pago por <b>${esc(b.benef_pagador === 'outro' ? (b.benef_pagador_nome || 'outra pessoa') : b.benef_pagador === 'eu' ? 'você' : (empresa(b.benef_empresa_id)?.nome || (rec.find(v => v.empresa_id) ? empresa(rec.find(v => v.empresa_id).empresa_id)?.nome : '') || 'empresa'))}</b></span><span><i class="bi bi-arrow-repeat"></i> ${rec.length ? rec.map(v => `${dinheiro(v.valor)} ${quando(v).toLowerCase()}${v.ativo ? '' : ' (pausada)'}`).join(' · ') : 'sem recarga mensal'}</span><span><i class="bi bi-geo-alt"></i> ${V_.onde.split(', ').slice(0, 3).join(', ')}</span></div></div></div>`; }).join('')}</div>`
      : '<div class="vazio-bonito"><i class="bi bi-basket2"></i><div>Cadastre o cartão do VR e o do VA (Pluxee, Alelo, Ticket, VR, Flash, Caju…). Cada um tem saldo próprio, fora das contas.</div></div>'}
  </section>

  <section class="painel">
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2"><h2 class="mb-0"><i class="bi bi-calendar2-check me-1"></i>Assinaturas, contas fixas e impostos anuais</h2>
      <button class="btn btn-dark btn-sm" data-acao="novaAssinatura"><i class="bi bi-plus-lg me-1"></i>Gasto fixo</button></div>
  ${gastos.length ? gastos.map(a => { const c = custoMensal(a); return `<div class="linha clicavel ${a.ativo ? '' : 'opacity-50'}" data-acao="editarAssinatura" data-id="${a.id}">
      <div class="ic"><i class="bi ${a.periodo === 'anual' ? 'bi-calendar-event' : 'bi-calendar2-check'}"></i></div>
      <div class="meio"><div class="t">${esc(a.descricao)} ${a.ativo ? '' : '<span class="status st-vazia">Pausada</span>'}</div>
        <div class="mini">${quando(a)} · ${a.forma === 'credito' ? esc(a.cartao_nome || 'Cartão') : esc(nomeForma[a.forma] || a.forma) + (a.conta_nome ? ' · ' + esc(a.conta_nome) : '')} · ${esc(a.cat_nome || 'Sem categoria')}${a.bem_nome ? ' · <i class="bi bi-box-seam"></i> ' + esc(a.bem_nome) : ''}${a.para_quem ? ' · <i class="bi bi-person"></i> de ' + esc(a.para_quem) : ''}${a.reemb_pessoa ? ' · <span class="pos">reembolsado por ' + esc(a.reemb_pessoa) + '</span>' : ''}</div></div>
      <div class="valor"><b>${dinheiro(a.periodo === 'anual' ? c.anual : c.total)}</b><div class="mini">${a.periodo === 'anual' ? 'por ano' : 'por mês'}${c.enc > 0 ? ' · com IOF/taxas' : ''}</div></div></div>`; }).join('')
    : '<p class="mini mb-0 vazio-p">Cadastre assinaturas (ChatGPT, Wellhub, streaming), contas fixas (aluguel, internet) e impostos anuais (IPVA, IPTU, licenciamento).</p>'}
  </section>`;
}

/* ---------- salário / renda fixa com holerite ---------- */
const linhaHolerite = (t, it = {}) => `<div class="row g-2 mb-2 item-hol" data-t="${t}"><div class="col-12 col-sm-7 hol-nome"><input class="form-control" name="hol_nome" maxlength="50" list="${t === 'P' ? 'listaProv' : 'listaDesc'}" placeholder="${t === 'P' ? 'Ex.: Adicional noturno' : 'Ex.: INSS, IRRF, plano de saúde'}" value="${esc(it.nome || '')}"></div><div class="col-10 col-sm-4 hol-val">${campoM('dinheiro', 'hol_valor', it.valor ?? '')}</div><div class="col-2 col-sm-1 d-flex"><button type="button" class="btn btn-outline-danger btn-sm w-100 px-0 rem-hol" aria-label="Remover">×</button></div></div>`;
function abrirSalario(id, padrao = {}) {
  const ac = contas();
  const a = id ? DB.um('SELECT * FROM assinaturas WHERE id=?', [id]) : Object.assign({ descricao: 'Salário', fonte: '', valor: '', bruto: '', conta_id: (ac.find(x => x.tipo === 'Conta salário') || ac.find(x => x.tipo !== 'Carteira' && x.tipo !== 'Benefício') || {}).id, dia: 5, dia_util: 1, categoria_id: catId('Salário'), inicio: ym(HOJE), fim: null, ativo: 1, holerite: JSON.stringify([{ t: 'D', nome: 'INSS', valor: '' }, { t: 'D', nome: 'IRRF', valor: '' }]) }, padrao);
  const contaAtual = a.conta_id ? conta(a.conta_id) : null;
  const emDinheiro = contaAtual ? contaAtual.tipo === 'Carteira' : false;
  const ehVale = contaAtual ? contaAtual.tipo === 'Benefício' : false;
  const catsR = categorias(a.categoria_id).filter(c => c.tipo !== 'D');
  const hol = holeriteDe(a);
  const corpo = `<div class="row g-3">
    <div class="col-sm-6"><label class="form-label">Descrição</label><input class="form-control" name="descricao" list="listaRendas" required maxlength="60" value="${esc(a.descricao)}">
      <datalist id="listaRendas"><option value="Salário"><option value="Pró-labore"><option value="Aposentadoria"><option value="Pensão"><option value="Aluguel recebido"><option value="Bolsa"><option value="Vale-refeição"><option value="Vale-alimentação"></datalist></div>
    ${campoOutro('fonte', 'Fonte pagadora', [[null, empresas().map(e => e.nome)]], a.fonte, { col: 'col-sm-6', vazio: '—', rotOutro: 'Outra (digitar)', rotCampo: 'Nome da fonte' })}
    <div class="col-12 f-hol"><div class="painel p-3">
      <div class="row g-2">
        <div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="chkHol" name="pelo_holerite" ${a.bruto > 0 || (!id && a.holerite) ? 'checked' : ''}><label class="form-check-label" for="chkHol">Informar pelo holerite (bruto, proventos e descontos)</label></div></div>
        <div class="col-sm-6 f-bruto"><label class="form-label">Salário bruto</label>${campoM('dinheiro', 'bruto', a.bruto ?? '')}</div>
        <div class="col-sm-6 f-liq-manual"><label class="form-label">Valor líquido previsto</label>${campoM('dinheiro', 'valor', a.valor)}<div class="mini mt-1"><i class="bi bi-info-circle"></i> Pode ser aproximado: quando cair, você confirma o valor de verdade.</div></div>
      </div>
      <div class="f-itens-hol mt-3">
        <div class="fw-semibold small mb-1">Proventos fixos (somam)</div><div id="holP"></div>
        <button type="button" class="btn btn-sm btn-outline-success mb-3" data-add="P"><i class="bi bi-plus-lg"></i> Provento</button>
        <div class="fw-semibold small mb-1">Descontos fixos (subtraem)</div><div id="holD"></div>
        <button type="button" class="btn btn-sm btn-outline-danger" data-add="D"><i class="bi bi-plus-lg"></i> Desconto</button>
        <datalist id="listaProv"><option value="Adicional noturno"><option value="Insalubridade"><option value="Periculosidade"><option value="Gratificação"><option value="Quinquênio / anuênio"><option value="Ajuda de custo"></datalist>
        <datalist id="listaDesc"><option value="INSS"><option value="IRRF"><option value="Plano de saúde"><option value="Plano odontológico"><option value="Vale-transporte"><option value="Adiantamento"><option value="Contribuição sindical"><option value="Pensão alimentícia"><option value="Empréstimo consignado"><option value="Faltas / atrasos"></datalist>
        <div class="mini mt-2">Informe os valores como estão no seu holerite (o INSS e o IRRF não são calculados pelo aplicativo).</div>
      </div>
      <div class="previa mt-3" id="resHol"></div>
    </div></div>
    <div class="col-6"><label class="form-label">Categoria</label><select class="form-select" name="categoria_id">${catsR.map(c => `<option value="${c.id}" ${c.id == a.categoria_id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></div>
    <div class="col-12"><label class="form-label d-block">Como recebe</label>
      <div class="btn-group seg-check w-100" role="group">
        <input type="radio" class="btn-check" name="como" id="comoConta" value="conta" ${emDinheiro || ehVale ? '' : 'checked'}><label class="btn btn-outline-dark" for="comoConta"><i class="bi bi-bank me-1"></i>Em conta</label>
        <input type="radio" class="btn-check" name="como" id="comoDinheiro" value="dinheiro" ${emDinheiro ? 'checked' : ''}><label class="btn btn-outline-dark" for="comoDinheiro"><i class="bi bi-cash-coin me-1"></i>Em dinheiro</label>
        <input type="radio" class="btn-check" name="como" id="comoVale" value="vale" ${ehVale ? 'checked' : ''}><label class="btn btn-outline-dark" for="comoVale"><i class="bi bi-basket2 me-1"></i>Cartão benefício</label>
      </div></div>
    <div class="col-12 f-conta"><label class="form-label">Conta e banco</label><select class="form-select" name="conta_id">${opcoesContas(emDinheiro || ehVale ? '' : a.conta_id, x => x.tipo !== 'Carteira' && x.tipo !== 'Benefício')}</select>
      <div class="mini mt-1">Não está na lista? <a href="#" data-acao="novaContaDeSalario">Cadastre a conta</a>.</div></div>
    <div class="col-12 f-vale"><label class="form-label">Cartão benefício (VA/VR)</label><select class="form-select" name="vale_id">${opcoesContas(ehVale ? a.conta_id : '', x => x.tipo === 'Benefício')}</select>
      <div class="mini mt-1">Cada vale tem saldo independente. Não está na lista? <a href="#" data-acao="novoCartaoBeneficio">Cadastre o cartão benefício</a>.</div></div>
    <div class="col-12 f-dinheiro"><div class="mini">O valor entra na <b>Carteira (dinheiro)</b>${ac.some(x => x.tipo === 'Carteira') ? '' : ', que será criada automaticamente'}.</div></div>
    <div class="col-6"><label class="form-label">Quando recebe</label><select class="form-select" name="dia_util"><option value="1" ${a.dia_util ? 'selected' : ''}>Dia útil</option><option value="0" ${a.dia_util ? '' : 'selected'}>Dia fixo</option></select></div>
    <div class="col-6"><label class="form-label lbl-dia">${a.dia_util ? 'Qual dia útil' : 'Dia'}</label>${campoM('int', 'dia', a.dia, 'data-min="1" data-max="31" maxlength="2"')}</div>
    <div class="col-6"><label class="form-label">Começa em</label><input class="form-control" name="inicio" type="month" value="${a.inicio}"></div>
    <div class="col-6"><label class="form-label">Termina em (opcional)</label><input class="form-control" name="fim" type="month" value="${a.fim || ''}"></div>
    <div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="chkAtivo" name="ativo" ${a.ativo ? 'checked' : ''}><label class="form-check-label" for="chkAtivo">Ativo (lançar todo mês)</label></div></div>
  </div><div class="previa mt-3" id="previa"></div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${id ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i> Excluir</button>' : ''}${botoesPadrao('Salvar')}`;
  const lerHol = f => [...f.querySelectorAll('.item-hol')].map(r => ({ t: r.dataset.t, nome: r.querySelector('[name=hol_nome]').value.trim(), valor: r2(num(r.querySelector('[name=hol_valor]').value)) })).filter(i => i.nome || i.valor);
  abrirJanela(id ? 'Editar salário / renda' : 'Salário / renda fixa', corpo, rodape, f => {
    $('#holP').innerHTML = hol.filter(i => i.t === 'P').map(i => linhaHolerite('P', i)).join('');
    $('#holD').innerHTML = hol.filter(i => i.t === 'D').map(i => linhaHolerite('D', i)).join('');
    f.addEventListener('click', e => {
      const ad = e.target.closest('[data-add]'); if (ad) { $('#hol' + ad.dataset.add).insertAdjacentHTML('beforeend', linhaHolerite(ad.dataset.add)); at(); }
      const rm = e.target.closest('.rem-hol'); if (rm) { rm.closest('.item-hol').remove(); at(); }
    });
    const at = () => {
      const como = f.elements.como.value;
      f.querySelectorAll('.f-conta').forEach(e => e.classList.toggle('d-none', como !== 'conta'));
      f.querySelectorAll('.f-vale').forEach(e => e.classList.toggle('d-none', como !== 'vale'));
      f.querySelectorAll('.f-dinheiro').forEach(e => e.classList.toggle('d-none', como !== 'dinheiro'));
      const pelo = f.pelo_holerite.checked;
      f.querySelectorAll('.f-bruto').forEach(e => e.classList.toggle('d-none', !pelo));
      const bruto = pelo ? num(f.bruto.value) : 0, temBruto = pelo && bruto > 0;
      f.querySelectorAll('.f-itens-hol').forEach(e => e.classList.toggle('d-none', !pelo));
      const h = resumoHolerite(bruto, lerHol(f));
      if (temBruto) { setM(f.valor, h.liquido); f.valor.readOnly = true; } else f.valor.readOnly = false;
      f.querySelector('#resHol').classList.toggle('d-none', !pelo);
      $('#resHol').innerHTML = temBruto ? `Bruto ${dinheiro(bruto)} + proventos ${dinheiro(h.prov)} − descontos ${dinheiro(h.desc)} (INSS ${dinheiro(h.inss)} · IRRF ${dinheiro(h.irrf)}${h.outros ? ' · outros ' + dinheiro(h.outros) : ''}) = <b class="pos">líquido ${dinheiro(h.liquido)}</b>` : 'Informe o salário bruto e os descontos: o líquido é calculado sozinho.';
      const util = f.dia_util.value === '1';
      f.querySelector('.lbl-dia').textContent = util ? 'Qual dia útil' : 'Dia';
      const dia = Math.min(31, Math.max(1, int(f.dia.value) || 1)), v = num(f.valor.value);
      const prox = (() => { let k = f.inicio.value || ym(HOJE); for (let i = 0; i < 24; i++) { const d = dataRecorrente({ dia, dia_util: util ? 1 : 0 }, k); if (d >= HOJE) return d; k = addM(k, 1); } return null; })();
      $('#previa').innerHTML = v > 0 ? `Entra <b>+ ${dinheiro(v)}</b> todo mês ${como === 'dinheiro' ? 'na carteira (dinheiro)' : como === 'vale' ? 'no cartão benefício' : 'na conta escolhida'}${prox ? ` · próximo: <b>${rotData(prox)}</b>` : ''}${util ? '<br><span class="mini">Dias úteis contam de segunda a sexta; feriados não são considerados — se cair num feriado, ajuste a data no lançamento.</span>' : ''}` : '<span class="mini">Informe o bruto e os descontos, ou só o valor líquido.</span>';
    };
    aoMudar(at); at();
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      if (!confirm('Excluir este item? Os valores já lançados continuam nos lançamentos e recebimentos.')) return;
      await DB.transacao(() => { removerPendentesFixo(id); DB.exec('DELETE FROM assinatura_meses WHERE assinatura_id=?', [id]); DB.exec('UPDATE lancamentos SET assinatura_id=NULL WHERE assinatura_id=?', [id]); DB.exec('UPDATE recebimentos SET assinatura_id=NULL WHERE assinatura_id=?', [id]); DB.exec('DELETE FROM assinaturas WHERE id=?', [id]); });
      fecharJanela(); aviso('Excluído.'); render();
    };
  }, async f => {
    const como = f.elements.como.value;
    const bruto = f.pelo_holerite.checked ? r2(num(f.bruto.value)) : 0, itensHol = bruto > 0 ? lerHol(f) : [];
    if (f.pelo_holerite.checked && !(bruto > 0)) { $('#erro').textContent = 'Informe o salário bruto (ou desligue “Informar pelo holerite” e preencha só o líquido).'; return false; }
    const d = { descricao: f.descricao.value.trim(), fonte: f.fonte.value.trim() || null, valor: r2(num(f.valor.value)), bruto: bruto > 0 ? bruto : null, holerite: itensHol.length ? JSON.stringify(itensHol) : null,
      categoria_id: Number(f.categoria_id.value) || catId('Salário'), dia: Math.min(31, Math.max(1, int(f.dia.value) || 1)), dia_util: f.dia_util.value === '1' ? 1 : 0,
      inicio: f.inicio.value || ym(HOJE), fim: f.fim.value || null, ativo: f.ativo.checked ? 1 : 0,
      conta_id: como === 'conta' ? Number(f.conta_id.value) || null : como === 'vale' ? Number(f.vale_id.value) || null : null,
      forma: como === 'dinheiro' ? 'dinheiro' : como === 'vale' ? 'beneficio' : 'transferencia', tipo: 'R', periodo: 'mensal' };
    if (!d.descricao) { $('#erro').textContent = 'Informe a descrição.'; return false; }
    if (!(d.valor > 0)) { $('#erro').textContent = 'O valor líquido precisa ser maior que zero.'; return false; }
    if (como === 'conta' && !d.conta_id) { $('#erro').textContent = 'Escolha a conta em que o salário cai (ou cadastre a conta).'; return false; }
    if (como === 'vale' && !d.conta_id) { $('#erro').textContent = 'Escolha o cartão benefício (ou cadastre um).'; return false; }
    if (d.dia_util && d.dia > 23) { $('#erro').textContent = 'Um mês tem no máximo 23 dias úteis.'; return false; }
    if (d.fim && d.fim < d.inicio) { $('#erro').textContent = 'O término deve ser depois do início.'; return false; }
    d.bem_id = a.bem_id || null;
    const cols = ['tipo', 'descricao', 'fonte', 'valor', 'bruto', 'holerite', 'forma', 'conta_id', 'dia', 'dia_util', 'categoria_id', 'inicio', 'fim', 'ativo', 'periodo', 'bem_id'];
    let n = 0;
    await DB.transacao(() => {
      if (como === 'dinheiro') d.conta_id = DB.valor("SELECT id FROM contas WHERE tipo='Carteira' AND ativo=1 ORDER BY id") || DB.exec("INSERT INTO contas(nome,tipo,saldo_inicial) VALUES ('Carteira','Carteira',0)");
      if (id) DB.exec(`UPDATE assinaturas SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`, [...cols.map(c => d[c]), id]);
      else DB.exec(`INSERT INTO assinaturas(${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map(c => d[c]));
      n = gerarAssinaturas();
    });
    aviso(n ? `Salvo. ${n} recebimento(s) lançado(s).` : 'Salvo.');
  });
}

/* ---------- recebimento avulso: hora extra, comissão, 13º, férias, adiantamento ---------- */
function abrirRecebimento(id, tipoPadrao) {
  const r = id ? DB.um('SELECT * FROM recebimentos WHERE id=?', [id]) : null;
  const prio = v => ['CLT', 'Servidor público', 'Estágio'].indexOf(v) + 1 || 9;
  const emp0 = [...empresas()].sort((x, y) => prio(x.vinculo) - prio(y.vinculo)).find(e => e.ativo && salarioDaEmpresa(e.id)) || empresas()[0];
  const sal = (emp0 && salarioDaEmpresa(emp0.id)) || DB.um("SELECT * FROM assinaturas WHERE tipo='R' AND ativo=1 AND bruto>0 ORDER BY id LIMIT 1") || DB.um("SELECT * FROM assinaturas WHERE tipo='R' AND ativo=1 ORDER BY id LIMIT 1");
  const brutoSal = sal ? (sal.bruto || sal.valor) : 0, jornada0 = emp0?.jornada || 220;
  const y = V.mes.slice(0, 4), tipo = r ? r.tipo : (tipoPadrao || 'Hora extra');
  const pre = { competencia: V.mes, data: HOJE, bruto: '', conta_id: sal?.conta_id || contas().find(a => a.tipo !== 'Benefício')?.id, fonte: emp0?.nome || sal?.fonte || '' };
  if (!r && brutoSal) {
    if (tipo === '13º salário – 1ª parcela') Object.assign(pre, { competencia: `${y}-11`, data: `${y}-11-30`, bruto: r2(brutoSal / 2) });
    if (tipo === '13º salário – 2ª parcela') Object.assign(pre, { competencia: `${y}-12`, data: `${y}-12-20`, bruto: r2(brutoSal / 2) });
    if (tipo === 'Férias') Object.assign(pre, { bruto: r2(brutoSal * 4 / 3) });
    if (tipo === 'Hora extra') pre.valor_hora = r2(brutoSal / jornada0);
  }
  const x = r || pre;
  const fontes = DB.todos('SELECT DISTINCT fonte FROM assinaturas WHERE fonte IS NOT NULL UNION SELECT DISTINCT fonte FROM recebimentos WHERE fonte IS NOT NULL').map(v => v.fonte);
  const dica = { '13º salário – 1ª parcela': 'A 1ª parcela do 13º é paga até 30 de novembro, normalmente metade do salário e sem descontos.', '13º salário – 2ª parcela': 'A 2ª parcela é paga até 20 de dezembro, com os descontos de INSS e IRRF sobre o 13º inteiro.', 'Férias': 'Férias = salário dos dias de férias + 1/3 constitucional. O valor sugerido é de 30 dias; ajuste conforme o seu recibo.', 'Adiantamento': 'O adiantamento (vale) é descontado depois no salário: inclua “Adiantamento” nos descontos do holerite.', 'Hora extra': 'O valor da hora sugerido é o salário bruto ÷ 220 horas. Ajuste se a sua jornada for outra.' };
  const corpo = `<div class="row g-3">
    <div class="col-sm-6"><label class="form-label">Tipo</label><select class="form-select" name="tipo">${TIPOS_RECEB.map(t => `<option ${t === tipo ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
    ${campoOutro('fonte', 'Empresa', [[null, empresas().map(e => e.nome)]], x.fonte, { col: 'col-sm-6', vazio: '—', rotOutro: 'Outra (digitar)', rotCampo: 'Nome da empresa' })}
    <div class="col-12"><div class="mini" id="dicaReceb"></div></div>
    <div class="col-4 f-he"><label class="form-label">Horas</label>${campoM('n2', 'horas', x.horas ?? '')}</div>
    <div class="col-4 f-he"><label class="form-label">Valor da hora</label>${campoM('dinheiro', 'valor_hora', x.valor_hora ?? '')}</div>
    <div class="col-4 f-he"><label class="form-label">Adicional</label><select class="form-select" name="adicional_pct">${[50, 60, 70, 100].map(p => `<option value="${p}" ${(x.adicional_pct || 50) == p ? 'selected' : ''}>${p}%</option>`).join('')}</select></div>
    <div class="col-6"><label class="form-label">Valor bruto</label>${campoM('dinheiro', 'bruto', x.bruto ?? '')}</div>
    <div class="col-6"><label class="form-label">INSS</label>${campoM('dinheiro', 'inss', x.inss || '')}</div>
    <div class="col-6"><label class="form-label">IRRF</label>${campoM('dinheiro', 'irrf', x.irrf || '')}</div>
    <div class="col-6"><label class="form-label">Outros descontos</label>${campoM('dinheiro', 'outros_desc', x.outros_desc || '')}</div>
    <div class="col-6"><label class="form-label">Mês de referência</label><input class="form-control" name="competencia" type="month" value="${x.competencia}"></div>
    <div class="col-6"><label class="form-label">Data em que recebeu</label><input class="form-control" name="data" type="date" value="${x.data}"></div>
    <div class="col-12"><label class="form-label">Recebido em</label><select class="form-select" name="conta_id">${opcoesContas(x.conta_id)}</select></div>
    <div class="col-12"><label class="form-label">Observação (opcional)</label><input class="form-control" name="observacao" maxlength="200" value="${esc(x.observacao || '')}"></div>
  </div><div class="previa mt-3" id="previa"></div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${r ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i> Excluir</button>' : ''}${botoesPadrao('Salvar')}`;
  const ler = f => { const bruto = r2(num(f.bruto.value)), inss = r2(num(f.inss.value)), irrf = r2(num(f.irrf.value)), outros = r2(num(f.outros_desc.value));
    return { tipo: f.tipo.value, fonte: f.fonte.value.trim() || null, bruto, inss, irrf, outros_desc: outros, liquido: r2(bruto - inss - irrf - outros), competencia: f.competencia.value || ym(HOJE), data: f.data.value || HOJE,
      conta_id: Number(f.conta_id.value) || null, observacao: f.observacao.value.trim() || null,
      horas: f.tipo.value === 'Hora extra' ? num(f.horas.value) || null : null, valor_hora: f.tipo.value === 'Hora extra' ? num(f.valor_hora.value) || null : null, adicional_pct: f.tipo.value === 'Hora extra' ? Number(f.adicional_pct.value) : null }; };
  abrirJanela(r ? 'Editar recebimento' : 'Novo recebimento', corpo, rodape, f => {
    const at = e => {
      const he = f.tipo.value === 'Hora extra';
      f.querySelectorAll('.f-he').forEach(el => el.classList.toggle('d-none', !he));
      $('#dicaReceb').textContent = dica[f.tipo.value] || '';
      if (e && e.target.name === 'fonte__sel' && !r) {
        const em = empresas().find(z => z.nome === f.fonte__sel.value), sx = em && salarioDaEmpresa(em.id), bb = sx ? (sx.bruto || sx.valor) : 0;
        if (sx?.conta_id) f.conta_id.value = sx.conta_id;
        if (bb) { if (he) setM(f.valor_hora, r2(bb / (em.jornada || 220))); else if (/13º/.test(f.tipo.value)) setM(f.bruto, r2(bb / 2)); else if (f.tipo.value === 'Férias') setM(f.bruto, r2(bb * 4 / 3)); }
      }
      if (he && e && ['horas', 'valor_hora', 'adicional_pct'].includes(e.target.name)) { const h = num(f.horas.value), vh = num(f.valor_hora.value); if (h > 0 && vh > 0) setM(f.bruto, r2(h * vh * (1 + Number(f.adicional_pct.value) / 100))); }
      const d = ler(f);
      $('#previa').innerHTML = d.bruto > 0 ? `${dinheiro(d.bruto)} − INSS ${dinheiro(d.inss)} − IRRF ${dinheiro(d.irrf)} − outros ${dinheiro(d.outros_desc)} = <b class="pos">líquido ${dinheiro(d.liquido)}</b> · entra em ${rotData(d.data)}` : '<span class="mini">Informe o valor bruto (e os descontos, se houver).</span>';
    };
    aoMudar(at); at();
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      if (!confirm('Excluir este recebimento? A entrada na conta também será removida.')) return;
      try { await DB.transacao(() => { DB.exec('DELETE FROM recebimentos WHERE id=?', [r.id]); if (r.lancamento_id) excluirLancamentoBD(r.lancamento_id); }); }
      catch (e) { return aviso('Não foi possível excluir: ' + e.message); }
      fecharJanela(); aviso('Recebimento excluído.'); render();
    };
  }, async f => {
    const d = ler(f);
    if (!(d.bruto > 0)) { $('#erro').textContent = 'Informe o valor bruto.'; return false; }
    if (d.liquido < 0) { $('#erro').textContent = 'Os descontos são maiores que o bruto.'; return false; }
    const conta_ = d.conta_id ? conta(d.conta_id) : null;
    const lanc = { tipo: 'R', descricao: d.tipo + (d.fonte ? ' – ' + d.fonte : ''), valor: d.liquido, data: d.data, categoria_id: catId(catRecebimento(d.tipo)),
      forma: conta_ && conta_.tipo === 'Carteira' ? 'dinheiro' : conta_ && conta_.tipo === 'Benefício' ? 'beneficio' : 'transferencia', conta_id: d.conta_id, cartao_id: null, parcelas: 1, juros_mes: 0, observacao: d.observacao };
    await DB.transacao(() => {
      let lid = r?.lancamento_id && DB.valor('SELECT id FROM lancamentos WHERE id=?', [r.lancamento_id]);
      if (lid) { DB.exec(`UPDATE lancamentos SET ${CAMPOS_LANC.map(c => c + '=?').join(',')} WHERE id=?`, [...CAMPOS_LANC.map(c => lanc[c] ?? (c === 'parcelas' ? 1 : ['juros_mes', 'iof_pct', 'taxa_fixa'].includes(c) ? 0 : null)), lid]); DB.exec('DELETE FROM parcelas WHERE lancamento_id=?', [lid]); gerarParcelas(lid, lanc); }
      else lid = inserirLancamento(lanc);
      const cols = ['tipo', 'fonte', 'competencia', 'data', 'bruto', 'inss', 'irrf', 'outros_desc', 'liquido', 'horas', 'valor_hora', 'adicional_pct', 'conta_id', 'observacao'];
      if (r) DB.exec(`UPDATE recebimentos SET ${cols.map(c => c + '=?').join(',')}, lancamento_id=? WHERE id=?`, [...cols.map(c => d[c]), lid, r.id]);
      else DB.exec(`INSERT INTO recebimentos(${cols.join(',')}, lancamento_id) VALUES (${cols.map(() => '?').join(',')}, ?)`, [...cols.map(c => d[c]), lid]);
    });
    aviso(r ? 'Recebimento atualizado.' : `${d.tipo}: ${dinheiro(d.liquido)} lançado.`);
  });
}

/* ---------- gastos fixos: assinaturas, contas fixas e impostos anuais ---------- */
function abrirAssinatura(id, padrao = {}) {
  const cs = cartoes(), ac = contas(), bs = bens();
  const a = id ? DB.um('SELECT * FROM assinaturas WHERE id=?', [id]) : Object.assign({ descricao: '', valor: '', forma: cs.length ? 'credito' : 'pix', cartao_id: cs[0]?.id, conta_id: ac.find(x => x.tipo !== 'Benefício')?.id, dia: new Date().getDate(), categoria_id: catId('Assinaturas'), inicio: ym(HOJE), fim: null, ativo: 1, iof_pct: 0, taxa_fixa: 0, periodo: 'mensal', mes: new Date().getMonth() + 1, parcelas_ano: 1 }, padrao);
  const pessoas = pessoasConhecidas();
  const corpo = `<div class="row g-3">
    <div class="col-12"><label class="form-label">Nome</label><input class="form-control" name="descricao" required maxlength="80" value="${esc(a.descricao)}" placeholder="Ex.: Wellhub (meu plano), Netflix, IPVA da PCX, IPTU"></div>
    <div class="col-sm-6"><label class="form-label">Frequência</label><select class="form-select" name="periodo"><option value="mensal" ${a.periodo !== 'anual' ? 'selected' : ''}>Todo mês</option><option value="anual" ${a.periodo === 'anual' ? 'selected' : ''}>Uma vez por ano (IPVA, IPTU, licenciamento…)</option></select></div>
    <div class="col-sm-6"><label class="form-label lbl-valor">Valor (R$)</label>${campoM('dinheiro', 'valor', a.valor)}</div>
    <div class="col-6 col-sm-4 f-anual"><label class="form-label">Mês da 1ª cobrança</label><select class="form-select" name="mes">${MESES_LONGOS.map((m, i) => `<option value="${i + 1}" ${(a.mes || 1) == i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
    <div class="col-6 col-sm-4 f-anual"><label class="form-label">Em quantas vezes</label>${campoM('int', 'parcelas_ano', a.parcelas_ano || 1, 'data-min="1" data-max="12" maxlength="2"')}</div>
    <div class="col-6 col-sm-4"><label class="form-label">Dia do vencimento</label>${campoM('int', 'dia', a.dia, 'data-min="1" data-max="31" maxlength="2"')}</div>
    <div class="col-sm-6"><label class="form-label">Pago com</label><select class="form-select" name="forma">
      ${[['credito', 'Cartão de crédito'], ['debito', 'Débito em conta'], ['pix', 'Pix'], ['transferencia', 'Boleto / transferência'], ['beneficio', 'Cartão benefício (VA/VR)']].map(([v, n]) => `<option value="${v}" ${a.forma === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="col-sm-6 f-cat"><label class="form-label">Categoria</label><select class="form-select" name="categoria_id">${categorias(a.categoria_id).filter(c => c.tipo !== 'R').map(c => `<option value="${c.id}" ${c.id == a.categoria_id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></div>
    <div class="col-12 f-cartao"><label class="form-label">Cartão</label><select class="form-select" name="cartao_id">${cs.length ? opcoesCartoes(a.cartao_id) : '<option value="">Cadastre um cartão primeiro</option>'}</select></div>
    <div class="col-12 f-conta"><label class="form-label lbl-conta">Conta</label><select class="form-select" name="conta_id" data-sel="${a.conta_id || ''}"></select></div>
    ${camposTaxa(a)}
    <div class="col-sm-6"><label class="form-label">Patrimônio (opcional)</label><select class="form-select" name="bem_id"><option value="">— nenhum —</option>${bs.map(b => `<option value="${b.id}" ${b.id == a.bem_id ? 'selected' : ''}>${esc(b.nome)}</option>`).join('')}</select></div>
    <div class="col-sm-6 f-tg"><label class="form-label lbl-tg">Tipo de gasto</label><select class="form-select" name="tipo_gasto" data-atual="${esc(a.tipo_gasto || '')}"></select></div>
    ${camposParaQuem(a, 'Para quem é')}<datalist id="listaPessoasA">${pessoas.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
    <div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="chkReembA" name="com_reemb" ${a.reemb_pessoa ? 'checked' : ''}><label class="form-check-label" for="chkReembA">Alguém me reembolsa esta cobrança</label></div></div>
    <div class="col-sm-6 f-reemb"><label class="form-label">Quem reembolsa</label>${selectPessoa('reemb_pessoa', a.reemb_pessoa || '')}</div>
    <div class="col-sm-6 f-reemb"><label class="form-label">Valor reembolsado por cobrança</label>${campoM('dinheiro', 'reemb_valor', a.reemb_valor ?? '')}<div class="mini mt-1">Já vem com o valor da cobrança; mude só se for parcial.</div></div>
    <div class="col-6"><label class="form-label">Começa em</label><input class="form-control" name="inicio" type="month" value="${a.inicio}"></div>
    <div class="col-6"><label class="form-label">Termina em (opcional)</label><input class="form-control" name="fim" type="month" value="${a.fim || ''}"></div>
    <div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="chkAtivo" name="ativo" ${a.ativo ? 'checked' : ''}><label class="form-check-label" for="chkAtivo">Ativo (lançar automaticamente)</label></div></div>
  </div><div class="previa mt-3" id="previa"></div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${id ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i> Excluir</button>' : ''}${botoesPadrao('Salvar')}`;
  const ler = f => ({ descricao: f.descricao.value.trim(), valor: r2(num(f.valor.value)), dia: Math.min(31, Math.max(1, int(f.dia.value) || 1)), forma: f.forma.value,
    categoria_id: Number(f.categoria_id.value) || null, cartao_id: f.forma.value === 'credito' ? Number(f.cartao_id.value) || null : null,
    conta_id: f.forma.value !== 'credito' ? Number(f.conta_id.value) || null : null, inicio: f.inicio.value || ym(HOJE), fim: f.fim.value || null, ativo: f.ativo.checked ? 1 : 0,
    periodo: f.periodo.value, mes: Number(f.mes.value), parcelas_ano: f.periodo.value === 'anual' ? Math.min(12, Math.max(1, int(f.parcelas_ano.value) || 1)) : 1,
    bem_id: Number(f.bem_id.value) || null, tipo_gasto: f.tipo_gasto.value || null, para_quem: ehEu(f.para_quem.value) ? null : f.para_quem.value.trim(),
    reemb_pessoa: f.com_reemb.checked ? (f.reemb_pessoa.value.replace('__nova', '').trim() || null) : null, reemb_valor: f.com_reemb.checked ? r2(num(f.reemb_valor.value)) : null, tipo: 'D', ...lerTaxa(f) });
  abrirJanela(id ? 'Editar gasto fixo' : 'Novo gasto fixo', corpo, rodape, f => {
    let catMexeu = !!id, pqAnt = f.para_quem.value, reembMexeu = !!id;
    f.categoria_id.addEventListener('change', () => { catMexeu = true; });
    f.com_reemb.addEventListener('change', () => { reembMexeu = true; });
    let rvManual = !!(id && a.reemb_valor);
    f.reemb_valor.addEventListener('input', () => { rvManual = true; });
    const at = () => {
      const cart = f.forma.value === 'credito', anual = f.periodo.value === 'anual';
      f.querySelectorAll('.f-cartao').forEach(e => e.classList.toggle('d-none', !cart));
      f.querySelectorAll('.f-conta').forEach(e => e.classList.toggle('d-none', cart));
      f.querySelectorAll('.f-anual').forEach(e => e.classList.toggle('d-none', !anual));
      f.querySelector('.lbl-valor').textContent = anual ? 'Valor total no ano (R$)' : 'Valor por mês (R$)';
      const grupo = f.forma.value === 'beneficio' ? 'b' : 'n';
      if (f.conta_id.dataset.grupo !== grupo) {
        const atualC = f.conta_id.value || f.conta_id.dataset.sel;
        const lista = contas(atualC).filter(x => grupo === 'b' ? x.tipo === 'Benefício' : x.tipo !== 'Benefício');
        f.conta_id.innerHTML = '<option value="">— sem conta —</option>' + lista.map(x => `<option value="${x.id}">${esc(nomeContaCurto(x))}${marcaArq(x)}</option>`).join('');
        f.conta_id.value = lista.some(x => String(x.id) === String(atualC)) ? atualC : (lista[0]?.id ?? '');
        f.conta_id.dataset.grupo = grupo; f.querySelector('.lbl-conta').textContent = grupo === 'b' ? 'Cartão benefício' : 'Conta';
      }
      const b = f.bem_id.value ? bem(Number(f.bem_id.value)) : null;
      const catNomeA = todasCategorias().find(c => c.id == f.categoria_id.value)?.nome || '';
      const modo = b ? b.tipo : catNomeA === 'Impostos e taxas' ? 'imposto' : '';
      f.querySelectorAll('.f-tg').forEach(e => e.classList.toggle('d-none', !modo));
      f.querySelectorAll('.f-cat').forEach(e => e.classList.toggle('d-none', !!b));
      if (!modo && !b) f.tipo_gasto.value = '';
      if (f.tipo_gasto.dataset.modo !== modo) {
        f.querySelector('.lbl-tg').textContent = modo === 'imposto' ? 'Qual imposto / taxa' : 'Tipo de gasto';
        const lista = b ? tiposGastoDoBem(b) : modo === 'imposto' ? IMPOSTOS_GOVERNO : [];
        const atualTg = f.tipo_gasto.value || f.tipo_gasto.dataset.atual;
        f.tipo_gasto.innerHTML = '<option value="">— nenhum —</option>' + lista.map(x => `<option ${x === atualTg ? 'selected' : ''}>${esc(x)}</option>`).join('');
        f.tipo_gasto.dataset.modo = modo;
      }
      if (b) { const c = catId(catDoBem(b, f.tipo_gasto.value)); if (c) f.categoria_id.value = c; }
      else if (!catMexeu && ehImposto(f.tipo_gasto.value)) { const c = catId('Impostos e taxas'); if (c) f.categoria_id.value = c; }
      if (f.para_quem.value !== pqAnt) { pqAnt = f.para_quem.value; if (!reembMexeu) { const pp = ehEu(pqAnt) ? null : pessoaPorNome(pqAnt); const re = !ehEu(pqAnt) && (!pp || pp.reembolsa); f.com_reemb.checked = re; if (re) { const nm = pqAnt.trim(); if (![...f.reemb_pessoa.options].some(o => o.value === nm)) f.reemb_pessoa.querySelector('option[value=__nova]').insertAdjacentHTML('beforebegin', `<option>${esc(nm)}</option>`); f.reemb_pessoa.value = nm; } else if (ehEu(pqAnt)) f.reemb_pessoa.value = ''; } }
      f.querySelectorAll('.f-reemb').forEach(e => e.classList.toggle('d-none', !f.com_reemb.checked));
      atualizarTaxa(f);
      const d0 = ler(f);
      if (f.com_reemb.checked && !rvManual && d0.valor > 0) { const n = d0.periodo === 'anual' ? d0.parcelas_ano : 1; setM(f.reemb_valor, custoAssinatura(d0, 0, n).total); }
      const d = ler(f);
      if (!(d.valor > 0)) { $('#previa').innerHTML = '<span class="mini">Informe o valor.</span>'; return; }
      const c = custoMensal(d);
      const rv = d.reemb_pessoa ? d.reemb_valor : 0;
      $('#previa').innerHTML = (anual
        ? `${d.parcelas_ano > 1 ? `${d.parcelas_ano}x de ${dinheiro(custoAssinatura(d, 0, d.parcelas_ano).total)}` : 'À vista'} a partir de ${MESES_LONGOS[d.mes - 1]} · total no ano <b>${dinheiro(c.anual)}</b> · média de ${dinheiro(c.total)}/mês`
        : `Cobrança mensal: ${dinheiro(c.base)}${c.enc > 0 ? ` + IOF/taxas <span class="neg">${dinheiro(c.enc)}</span>` : ''} = <b>${dinheiro(c.total)}</b> · por ano ${dinheiro(c.total * 12)}`)
        + (d.para_quem ? `<br><i class="bi bi-person"></i> Gasto de <b>${esc(d.para_quem)}</b>` : '')
        + (d.reemb_pessoa ? `<br><i class="bi bi-arrow-return-left"></i> ${esc(d.reemb_pessoa)} reembolsa <b class="pos">${dinheiro(rv)}</b> ${anual ? 'por parcela' : 'por mês'} (entra em “A receber”)` : '');
    };
    aoMudar(at); at();
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      if (!confirm('Excluir este gasto fixo? As cobranças já lançadas continuam nos lançamentos.')) return;
      await DB.transacao(() => { removerPendentesFixo(id); DB.exec('DELETE FROM assinatura_meses WHERE assinatura_id=?', [id]); DB.exec('UPDATE lancamentos SET assinatura_id=NULL WHERE assinatura_id=?', [id]); DB.exec('DELETE FROM assinaturas WHERE id=?', [id]); });
      fecharJanela(); aviso('Gasto fixo excluído.'); render();
    };
  }, async f => {
    const d = ler(f);
    if (!d.descricao) { $('#erro').textContent = 'Informe o nome.'; return false; }
    if (!(d.valor > 0)) { $('#erro').textContent = 'Informe o valor.'; return false; }
    if (d.forma === 'credito' && !d.cartao_id) { $('#erro').textContent = 'Escolha o cartão.'; return false; }
    if (f.com_reemb.checked && !d.reemb_pessoa) { $('#erro').textContent = 'Informe quem reembolsa.'; return false; }
    if (f.com_reemb.checked && !(d.reemb_valor > 0)) { $('#erro').textContent = 'Informe o valor reembolsado (ou desligue o reembolso).'; return false; }
    if (d.fim && d.fim < d.inicio) { $('#erro').textContent = 'O término deve ser depois do início.'; return false; }
    const cols = ['tipo', 'descricao', 'valor', 'moeda', 'valor_moeda', 'cotacao', 'iof_pct', 'taxa_fixa', 'forma', 'cartao_id', 'conta_id', 'dia', 'categoria_id', 'inicio', 'fim', 'ativo', 'periodo', 'mes', 'parcelas_ano', 'bem_id', 'tipo_gasto', 'para_quem', 'reemb_pessoa', 'reemb_valor'];
    let n = 0;
    await DB.transacao(() => {
      if (id) DB.exec(`UPDATE assinaturas SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`, [...cols.map(c => d[c]), id]);
      else DB.exec(`INSERT INTO assinaturas(${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map(c => d[c]));
      n = gerarAssinaturas();
    });
    aviso(n ? `Salvo. ${n} cobrança(s) lançada(s).` : 'Salvo.');
  });
}


/* ============================================================
   VEÍCULOS E IMÓVEIS (PATRIMÔNIO)
   ============================================================ */
const SIT_IMOVEL = { 'Casa própria (quitada)': 'quitada', 'Própria financiada': 'financiada', 'Em construção': 'obra', 'Moro de aluguel': 'aluguel', 'Alugado para terceiros': 'alugado', 'Temporada / lazer': 'temporada', 'Comercial': 'comercial' };
const USOS_IMOVEL = ['Casa própria (quitada)', 'Própria financiada', 'Em construção', 'Moro de aluguel', 'Alugado para terceiros', 'Temporada / lazer', 'Comercial'];
const ETAPAS_OBRA = ['Projeto e documentação (alvará)', 'Terreno', 'Fundação', 'Estrutura', 'Alvenaria', 'Cobertura / telhado', 'Instalação elétrica', 'Instalação hidráulica', 'Revestimentos e pisos', 'Esquadrias (portas e janelas)', 'Pintura', 'Acabamento', 'Mão de obra', 'Materiais', 'Aluguel de equipamentos'];
const SUBTIPOS = { veiculo: ['Moto', 'Carro', 'Caminhonete', 'Utilitário', 'Outro'], imovel: ['Casa', 'Apartamento', 'Terreno', 'Sala comercial', 'Galpão', 'Chácara / sítio', 'Outro'], outro: ['Eletrônico', 'Equipamento', 'Joia', 'Outro'] };
const ROT_TIPO_BEM = { veiculo: 'Veículo', imovel: 'Imóvel', outro: 'Outro bem' };
function tiposGastoDoBem(b) {
  if (!b) return [];
  if (b.tipo === 'imovel' && b.uso === 'Em construção') return [...ETAPAS_OBRA, ...TIPOS_GASTO.imovel.filter(x => !ETAPAS_OBRA.includes(x))];
  return TIPOS_GASTO[b.tipo] || TIPOS_GASTO.outro;
}
function kmAtual(bemId) {
  return Math.max(0, DB.valor('SELECT MAX(km) FROM lancamentos WHERE bem_id=?', [bemId]) || 0, DB.valor('SELECT MAX(km) FROM km_registros WHERE bem_id=?', [bemId]) || 0, DB.valor('SELECT km_inicial FROM bens WHERE id=?', [bemId]) || 0);
}
/* gastos e receitas ligados ao bem (custo = soma das parcelas, inclui IOF e juros) */
function movimentosDoBem(bemId) {
  return DB.todos(`SELECT l.*, c.nome cat_nome, (SELECT COALESCE(SUM(p.valor),0) FROM parcelas p WHERE p.lancamento_id=l.id AND p.tipo=l.tipo) total,
    (SELECT COUNT(*) FROM itens_servico i WHERE i.lancamento_id=l.id) n_itens
    FROM lancamentos l LEFT JOIN categorias c ON c.id=l.categoria_id WHERE l.bem_id=? ORDER BY l.data DESC, l.id DESC`, [bemId]);
}
function leiturasKm(b) {
  const L = DB.todos('SELECT data, km FROM lancamentos WHERE bem_id=? AND km IS NOT NULL UNION ALL SELECT data, km FROM km_registros WHERE bem_id=?', [b.id, b.id]);
  if (b.km_inicial != null) L.push({ data: b.data_compra || '1900-01-01', km: b.km_inicial });
  return L.sort((a, x) => a.data.localeCompare(x.data) || a.km - x.km);
}
function kmNoAno(b, ano) {
  const L = leiturasKm(b); if (!L.length) return 0;
  const antes = L.filter(x => x.data < ano + '-01-01').pop(), noAno = L.filter(x => x.data.startsWith(ano));
  if (!noAno.length) return 0;
  const ini = antes ? antes.km : noAno[0].km, fim = Math.max(...noAno.map(x => x.km));
  return Math.max(0, fim - ini);
}
/* consumo médio pelo método do tanque cheio: km entre dois tanques cheios ÷ litros colocados nesse intervalo */
function consumoVeiculo(movs) {
  const ab = movs.filter(m => m.tipo_gasto === 'Combustível' && m.km && m.litros > 0).sort((a, b) => a.km - b.km || a.data.localeCompare(b.data));
  let ultCheio = null, acc = 0, dist = 0, lit = 0; const seg = [];
  for (const a of ab) {
    const cheio = a.tanque_cheio !== 0;
    if (ultCheio === null) { if (cheio) ultCheio = a.km; continue; }
    acc += a.litros;
    if (cheio) { const d = a.km - ultCheio; if (d > 0 && acc > 0) { seg.push({ id: a.id, kml: d / acc }); dist += d; lit += acc; } ultCheio = a.km; acc = 0; }
  }
  const litrosTot = ab.reduce((s, a) => s + a.litros, 0), valorComb = ab.reduce((s, a) => s + a.total, 0);
  return { media: lit > 0 ? dist / lit : null, ultimo: seg.length ? seg[seg.length - 1].kml : null, porId: Object.fromEntries(seg.map(x => [x.id, x.kml])), precoMedio: litrosTot > 0 ? valorComb / litrosTot : null, abast: ab };
}
function statusLembrete(b, lem) {
  const ult = DB.um('SELECT data, km FROM lancamentos WHERE bem_id=? AND tipo_gasto=? ORDER BY data DESC, id DESC LIMIT 1', [b.id, lem.tipo_gasto]);
  const ka = kmAtual(b.id);
  const baseKm = ult?.km ?? null, baseData = ult?.data ?? null;
  const proxKm = lem.intervalo_km && baseKm != null ? baseKm + lem.intervalo_km : null;
  const proxData = lem.intervalo_meses && baseData ? addMData(baseData, lem.intervalo_meses) : null;
  if (!ult) return { st: 'sem', txt: `Nenhuma ${lem.tipo_gasto.toLowerCase()} registrada ainda — registre a última para o aplicativo calcular a próxima.`, proxKm, proxData };
  const faltaKm = proxKm != null ? proxKm - ka : null;
  const dias = proxData ? Math.round((pd(proxData) - pd(HOJE)) / 864e5) : null;
  const venc = (faltaKm != null && faltaKm <= 0) || (dias != null && dias <= 0);
  const prox = (faltaKm != null && faltaKm <= Math.max(300, lem.intervalo_km * 0.1)) || (dias != null && dias <= 15);
  const partes = [];
  if (proxKm != null) partes.push(faltaKm <= 0 ? `passou ${Math.abs(faltaKm).toLocaleString('pt-BR')} km (era aos ${proxKm.toLocaleString('pt-BR')} km)` : `faltam ${faltaKm.toLocaleString('pt-BR')} km (aos ${proxKm.toLocaleString('pt-BR')} km)`);
  if (proxData) partes.push(dias <= 0 ? `venceu em ${rotData(proxData)}` : `até ${rotData(proxData)}`);
  return { st: venc ? 'vencido' : prox ? 'proximo' : 'ok', txt: `Última em ${rotData(ult.data)}${ult.km != null ? ' aos ' + ult.km.toLocaleString('pt-BR') + ' km' : ''} · próxima: ${partes.join(' ou ') || '—'}`, proxKm, proxData };
}
function pneusVeiculo(b, movs) {
  const ka = kmAtual(b.id), porPos = {};
  movs.filter(m => m.tipo_gasto === 'Pneu').sort((a, x) => a.data.localeCompare(x.data)).forEach(m => { porPos[m.pneu_pos || 'Pneu'] = m; });
  return Object.entries(porPos).map(([pos, m]) => {
    const rodado = m.km != null ? Math.max(0, ka - m.km) : null, vida = m.pneu_vida_km || null;
    const pct = rodado != null && vida ? Math.min(100, rodado / vida * 100) : null;
    return { pos, m, rodado, vida, pct, st: pct == null ? 'sem' : pct >= 100 ? 'vencido' : pct >= 85 ? 'proximo' : 'ok' };
  });
}
const seloSt = st => ({ vencido: '<span class="status st-vencida">Atrasado</span>', proximo: '<span class="status st-fechada">Em breve</span>', ok: '<span class="status st-paga">Em dia</span>', sem: '<span class="status st-vazia">Sem registro</span>' }[st]);
function barrasMeses(vals, ano) {
  const max = Math.max(1, ...vals);
  return vals.map((v, i) => `<div class="barra"><span>${MESES[i]}/${String(ano).slice(2)}</span><div class="trilho"><div class="enche" style="--bc:${corEscala(v / max)};width:${(v / max * 100).toFixed(1)}%"></div></div><span class="valor">${dinheiro(v)}</span></div>`).join('');
}
function barrasLista(pares) {
  const max = Math.max(1, ...pares.map(x => x[1]));
  return pares.map(([n, v]) => `<div class="barra cat"><span class="text-truncate" title="${esc(n)}">${esc(n)}</span><div class="trilho"><div class="enche" style="--bc:${corCategoria(n)};width:${(v / max * 100).toFixed(1)}%"></div></div><span class="valor">${dinheiro(v)}</span></div>`).join('');
}

function telaPatrimonio(grupo = 'veiculos') {
  if (V.bem && bem(V.bem)?.ativo) return telaBem(bem(V.bem));
  V.bem = null;
  const ehVeic = grupo === 'veiculos';
  const bs = bens().filter(b => ehVeic ? b.tipo === 'veiculo' : b.tipo !== 'veiculo'), ano = HOJE.slice(0, 4), R = resumoSaldos();   // a lista sempre mostra o ano de hoje
  const valorBens = r2(bs.reduce((s, b) => s + (b.valor_atual || b.valor_compra || 0), 0));
  const gastoAno = r2(bs.reduce((s, b) => s + movimentosDoBem(b.id).filter(m => m.tipo === 'D' && m.data.startsWith(ano)).reduce((a, m) => a + m.total, 0), 0));
  const grupo_ = (tipo, titulo, icone) => {
    const lista = bs.filter(b => b.tipo === tipo); if (!lista.length) return '';
    return `${ehVeic ? '' : `<h2 class="h6 fw-bold mt-3 mb-2"><i class="bi ${icone} me-1"></i>${titulo}</h2>`}<div class="row g-3">${lista.map(b => {
      const movs = movimentosDoBem(b.id), g = r2(movs.filter(m => m.tipo === 'D' && m.data.startsWith(ano)).reduce((a, m) => a + m.total, 0));
      const rec = r2(movs.filter(m => m.tipo === 'R' && m.data.startsWith(ano)).reduce((a, m) => a + m.total, 0));
      let extra = '', alertas = 0;
      if (b.tipo === 'veiculo') {
        const c = consumoVeiculo(movs), ka = kmAtual(b.id);
        DB.todos('SELECT * FROM lembretes_bem WHERE bem_id=? AND ativo=1', [b.id]).forEach(l => { if (['vencido', 'proximo'].includes(statusLembrete(b, l).st)) alertas++; });
        pneusVeiculo(b, movs).forEach(p => { if (['vencido', 'proximo'].includes(p.st)) alertas++; });
        extra = `${ka ? ka.toLocaleString('pt-BR') + ' km' : 'km não informado'}${c.media ? ' · ' + c.media.toFixed(1).replace('.', ',') + ' km/l' : ''}`;
      } else if (b.tipo === 'imovel') {
        extra = esc(b.uso || '');
        if (b.uso === 'Em construção' && b.orcamento > 0) { const tot = movs.filter(m => m.tipo === 'D').reduce((a, m) => a + m.total, 0); extra += ` · obra ${Math.round(tot / b.orcamento * 100)}% do orçamento`; }
        if (rec > 0) extra += ` · recebeu ${dinheiro(rec)} em ${ano}`;
      }
      return `<div class="col-md-6"><section class="painel h-100 clicavel" data-acao="abrirBem" data-id="${b.id}">
        <div class="d-flex gap-3 align-items-start"><div class="ic-grande"><i class="bi ${iconeBem(b)}"></i></div>
        <div class="flex-grow-1 min-w-0"><div class="fw-bold">${esc(b.nome)} ${alertas ? `<span class="status st-vencida">${alertas} aviso(s)</span>` : ''}</div>
          <div class="mini">${esc([b.subtipo, [b.marca, b.modelo].filter(Boolean).join(' '), b.ano].filter(Boolean).join(' · '))} ${placaHtml(b.placa)}</div>
          <div class="mini">${extra}</div></div>
        <div class="text-end"><div class="valor fw-bold">${dinheiro(b.valor_atual || b.valor_compra || 0)}</div><div class="mini">gasto em ${ano}: ${dinheiro(g)}</div></div></div>
        ${b.tipo === 'veiculo' ? infoIpvaVeiculo(b) : ''}
      </section></div>`; }).join('')}</div>`;
  };
  const todosValor = r2(bens().reduce((x, b) => x + (b.valor_atual || b.valor_compra || 0), 0));
  const plTotal = r2(todosValor + R.dinheiroVivo + R.bancos - R.devendo - R.futuro); // sem VR/VA
  return `<div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
    <div class="d-flex align-items-center gap-3"><div class="ic-grande"><i class="bi ${ehVeic ? 'bi-car-front' : 'bi-house-door'}"></i></div><h1 class="h4 fw-bold mb-0">${ehVeic ? 'Veículos' : 'Imóveis e outros bens'}</h1></div>
    <div class="d-flex flex-wrap gap-2">${ehVeic
      ? '<button class="btn btn-warning btn-sm" data-acao="novoBem" data-id="veiculo"><i class="bi bi-plus-lg"></i>Veículo</button>'
      : '<button class="btn btn-warning btn-sm" data-acao="novoBem" data-id="imovel"><i class="bi bi-plus-lg"></i>Imóvel</button><button class="btn btn-outline-secondary btn-sm" data-acao="novoBem" data-id="outro"><i class="bi bi-plus-lg"></i>Outro bem</button>'}</div></div>
  <div class="row g-3 mb-2">
    <div class="col-6 col-md-4"><div class="kpi"><span>${ehVeic ? 'Valor dos veículos' : 'Valor dos bens'}</span><b>${dinheiro(valorBens)}</b></div></div>
    <div class="col-6 col-md-4"><div class="kpi"><span>Gasto em ${ano}</span><b class="neg">${dinheiro(gastoAno)}</b></div></div>
    ${ehVeic ? '' : `<div class="col-12 col-md-4"><div class="kpi"><span>Patrimônio líquido</span><b class="${plTotal < 0 ? 'neg' : ''}">${dinheiro(plTotal)}</b></div></div>`}
  </div>
  ${bs.length ? (ehVeic ? grupo_('veiculo', 'Veículos', 'bi-car-front') : grupo_('imovel', 'Imóveis', 'bi-house-door') + grupo_('outro', 'Outros bens', 'bi-box-seam'))
    : `<div class="painel boas-vindas mt-3"><div class="bv-topo"><span class="bv-fig" style="--ac:${ehVeic ? '#f08c00' : '#a5682a'}"><i class="bi ${ehVeic ? 'bi-car-front-fill' : 'bi-house-heart-fill'}"></i></span><div>
        <h2 class="bv-tit">${ehVeic ? 'Cadastre seu primeiro veículo' : 'Cadastre seu imóvel ou outro bem'}</h2>
        <p class="bv-sub">${ehVeic ? 'Acompanhe combustível, consumo, manutenção, pneus, IPVA e licenciamento pelo final da placa.' : 'Acompanhe IPTU, condomínio, financiamento, aluguel e quanto seus bens valem.'}</p></div></div>
      <div class="grade-escolha bv-grade">${(ehVeic ? [['veiculo:Carro', 'bi-car-front', 'Carro', 'passeio ou utilitário', '#2366c4'], ['veiculo:Moto', 'bi-scooter', 'Moto', 'scooter, street, trail', '#f08c00'], ['veiculo:Caminhonete', 'bi-truck-front', 'Caminhonete', 'picape ou SUV', '#0ca678'], ['veiculo:Outro', 'bi-truck', 'Outro veículo', 'caminhão, barco…', '#7048e8']]
        : [['imovel:Casa', 'bi-house-door', 'Casa', 'própria, alugada ou financiada', '#a5682a'], ['imovel:Apartamento', 'bi-building', 'Apartamento', 'com condomínio', '#2366c4'], ['imovel:Terreno', 'bi-tree', 'Terreno', 'lote, chácara, sítio', '#0ca678'], ['outro', 'bi-box-seam', 'Outro bem', 'eletrônico, equipamento, joia', '#7048e8']]).map(([t, ic, rot, sub, cor]) => `<button type="button" class="escolha" style="--ac:${cor}" data-acao="novoBem" data-id="${t}"><span class="ab-ic"><i class="bi ${ic}"></i></span><b>${rot}</b><small class="mini">${sub}</small></button>`).join('')}</div></div>`}
  ${ehVeic ? blocoIpvaLic(bs) : ''}`;
}

function telaBem(b) {
  const ano = V.ano || HOJE.slice(0, 4), movs = movimentosDoBem(b.id);
  const D = movs.filter(m => m.tipo === 'D'), Rr = movs.filter(m => m.tipo === 'R');
  const dAno = D.filter(m => m.data.startsWith(ano)), rAno = Rr.filter(m => m.data.startsWith(ano));
  const gastoAno = r2(dAno.reduce((s, m) => s + m.total, 0)), recAno = r2(rAno.reduce((s, m) => s + m.total, 0));
  const meses = Array(12).fill(0); dAno.forEach(m => { meses[Number(m.data.slice(5, 7)) - 1] += m.total; });
  const mesesComDados = Math.max(1, ano === HOJE.slice(0, 4) ? new Date().getMonth() + 1 : 12);
  const porTipo = {}; dAno.forEach(m => { const k = m.tipo_gasto || m.cat_nome || 'Outros'; porTipo[k] = (porTipo[k] || 0) + m.total; });
  const tipos = Object.entries(porTipo).sort((a, x) => x[1] - a[1]);
  const fixos = DB.todos('SELECT * FROM assinaturas WHERE bem_id=? ORDER BY tipo, descricao', [b.id]);
  const cab = `<div class="d-flex align-items-center gap-2 mb-2"><button class="btn btn-sm btn-outline-secondary" data-acao="voltarBens"><i class="bi bi-arrow-left"></i> ${b.tipo === 'veiculo' ? 'Veículos' : 'Imóveis e outros bens'}</button></div>
  <div class="d-flex align-items-center gap-3 mb-3 cab-bem"><div class="ic-grande"><i class="bi ${iconeBem(b)}"></i></div>
    <div class="flex-grow-1 min-w-0"><h1 class="h4 fw-bold mb-0">${esc(b.nome)}</h1><div class="mini">${esc([ROT_TIPO_BEM[b.tipo], b.subtipo, [b.marca, b.modelo].filter(Boolean).join(' '), b.ano, b.uso].filter(Boolean).join(' · '))} ${placaHtml(b.placa)}</div></div>
    <button class="btn btn-outline-secondary btn-ic-redondo" data-acao="editarBem" data-id="${b.id}" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button></div>
  <div class="acoes-bem mb-3">${((l) => l.map(x => [...x.slice(0, 5), !!x[5], l.length % 2 === 1]))([
    ['gastoBem', 'bi-plus-lg', 'Registrar gasto', 'qualquer despesa', '#2f7fd8', true],
    ...(b.tipo === 'veiculo' ? [['abastecer', 'bi-fuel-pump', 'Abastecer', 'litros e km', '#f08c00'], ['novoKm', 'bi-speedometer2', 'Atualizar km', 'hodômetro', '#0ca678'], ['ipvaLic', 'bi-calendar-check', 'IPVA e licenc.', 'datas pela placa', '#e03131']] : []),
    ...(b.tipo === 'imovel' && b.uso === 'Alugado para terceiros' ? [['aluguelRecebido', 'bi-cash-coin', 'Aluguel recebido', 'registrar entrada', '#2f9e44']] : []),
    ['fixoBem', 'bi-calendar-event', b.tipo === 'veiculo' ? 'Seguro / fixo' : b.tipo === 'imovel' ? 'IPTU e fixos' : 'Gasto fixo', b.tipo === 'imovel' ? 'condomínio, financ.' : 'todo mês ou ano', '#7048e8']
  ]).map(([ac, ic, rot, sub, cor, pri, impar]) => `<button class="acao-bem ${pri ? 'pri' : ''} ${pri && impar ? 'span2' : ''}" style="--ac:${cor}" data-acao="${ac}" data-id="${b.id}"><span class="ab-ic"><i class="bi ${ic}"></i></span><span class="ab-txt"><b>${rot}</b><small>${sub}</small></span></button>`).join('')}</div>
  <div class="d-flex align-items-center gap-2 mb-3"><button class="btn btn-sm btn-outline-secondary" data-acao="anoAnterior" aria-label="Ano anterior"><i class="bi bi-chevron-left"></i></button><b>${ano}</b><button class="btn btn-sm btn-outline-secondary" data-acao="anoProximo" aria-label="Próximo ano"><i class="bi bi-chevron-right"></i></button></div>`;
  const listaFixos = `<section class="painel h-100"><h2>Fixos ligados a ${esc(b.nome)}</h2>${fixos.length ? fixos.map(a => { const c = custoMensal(a); return `<div class="linha clicavel" data-acao="editarAssinatura" data-id="${a.id}"><div class="meio"><div class="t">${esc(a.descricao)}</div><div class="mini">${a.periodo === 'anual' ? `Anual · ${MESES[(a.mes || 1) - 1]}${a.parcelas_ano > 1 ? ' em ' + a.parcelas_ano + 'x' : ''}` : 'Mensal'}${a.ativo ? '' : ' · pausado'}</div></div><div class="valor ${a.tipo === 'R' ? 'pos' : ''}">${a.tipo === 'R' ? '+ ' : ''}${dinheiro(a.periodo === 'anual' ? c.anual : c.total)}<div class="mini">${a.periodo === 'anual' ? 'por ano' : 'por mês'}</div></div></div>`; }).join('') : `<p class="mini mb-0">${b.tipo === 'veiculo' ? 'Use “IPVA e licenciamento (SP)”: as datas saem do final da placa. O seguro você cadastra em “Seguro / outro fixo”.' : b.tipo === 'imovel' ? 'Cadastre IPTU (anual), condomínio, financiamento ou aluguel: o aplicativo lança e avisa antes do vencimento.' : 'Nenhum gasto fixo.'}</p>`}</section>`;
  const historico = `<section class="painel"><h2>Histórico de ${esc(b.nome)}</h2>${movs.length ? movs.slice(0, 60).map(m => `<div class="linha clicavel" data-acao="editarLancamento" data-id="${m.id}">
      <div class="ic"><i class="bi ${m.tipo === 'R' ? 'bi-cash' : m.tipo_gasto === 'Combustível' ? 'bi-fuel-pump' : /óleo|Revisão|Manutenção|Peças/.test(m.tipo_gasto || '') ? 'bi-tools' : m.tipo_gasto === 'Pneu' ? 'bi-pneu' : ehImposto(m.tipo_gasto) ? 'bi-bank2' : 'bi-receipt'}"></i></div>
      <div class="meio"><div class="t">${esc(m.descricao)}</div><div class="mini">${rotData(m.data)} · ${esc(m.tipo_gasto || m.cat_nome || '')}${m.km ? ' · ' + m.km.toLocaleString('pt-BR') + ' km' : ''}${m.litros ? ' · ' + fmtMasc('lt', m.litros) : ''}${m.n_itens ? ' · ' + m.n_itens + ' item(ns)' : ''}</div></div>
      <div class="valor ${m.tipo === 'R' ? 'pos' : ''}">${m.tipo === 'R' ? '+ ' : ''}${dinheiro(m.total)}</div></div>`).join('') : '<p class="mini mb-0 vazio-p">Nenhum gasto registrado. Use “Registrar gasto”.</p>'}</section>`;

  if (b.tipo === 'veiculo') {
    const c = consumoVeiculo(movs), ka = kmAtual(b.id), kmAno = kmNoAno(b, ano);
    const comb = r2(dAno.filter(m => m.tipo_gasto === 'Combustível').reduce((s, m) => s + m.total, 0));
    const lems = DB.todos('SELECT * FROM lembretes_bem WHERE bem_id=? ORDER BY tipo_gasto', [b.id]);
    const pneus = pneusVeiculo(b, movs);
    const kms = DB.todos('SELECT * FROM km_registros WHERE bem_id=? ORDER BY data DESC, id DESC LIMIT 5', [b.id]);
    return cab + `
    <div class="row g-3 mb-3">
      <div class="col-6 col-md-3"><div class="kpi"><span>Km atual</span><b>${ka ? ka.toLocaleString('pt-BR') : '—'}</b><span>${kmAno ? kmAno.toLocaleString('pt-BR') + ' km rodados em ' + ano : 'informe o km nos gastos'}</span></div></div>
      <div class="col-6 col-md-3"><div class="kpi"><span>Consumo médio</span><b>${c.media ? c.media.toFixed(1).replace('.', ',') + ' km/l' : '—'}</b><span>${c.ultimo ? 'último: ' + c.ultimo.toFixed(1).replace('.', ',') + ' km/l' : 'precisa de 2 tanques cheios com km'}</span></div></div>
      <div class="col-6 col-md-3"><div class="kpi"><span>Custo por km (${ano})</span><b>${kmAno ? dinheiro(gastoAno / kmAno) : '—'}</b><span>${kmAno ? 'só combustível: ' + dinheiro(comb / kmAno) : ''}</span></div></div>
      <div class="col-6 col-md-3"><div class="kpi"><span>Custo em ${ano}</span><b class="neg">${dinheiro(gastoAno)}</b><span>média ${dinheiro(gastoAno / mesesComDados)}/mês</span></div></div>
    </div>
    <div class="row g-3 mb-3">
      <div class="col-lg-6"><section class="painel h-100"><div class="d-flex justify-content-between align-items-center mb-2"><h2 class="mb-0"><i class="bi bi-tools me-1"></i>Manutenção</h2><button class="btn btn-sm btn-outline-dark" data-acao="novoLembrete" data-id="${b.id}"><i class="bi bi-plus-lg"></i> Lembrete</button></div>
        ${lems.length ? lems.map(l => { const s = statusLembrete(b, l); return `<div class="linha clicavel ${l.ativo ? '' : 'opacity-50'}" data-acao="editarLembrete" data-id="${l.id}"><div class="meio"><div class="t">${esc(l.tipo_gasto)} ${seloSt(s.st)}</div><div class="mini">A cada ${[l.intervalo_km ? l.intervalo_km.toLocaleString('pt-BR') + ' km' : '', l.intervalo_meses ? l.intervalo_meses + ' meses' : ''].filter(Boolean).join(' ou ')} · ${esc(s.txt)}</div></div></div>`; }).join('')
          : '<p class="mini mb-0">Crie lembretes de troca de óleo, revisão, corrente, filtro… com o intervalo do manual do seu veículo (por km e/ou meses). O aplicativo avisa quando estiver perto.</p>'}
      </section></div>
      <div class="col-lg-6"><section class="painel h-100"><h2><i class="bi bi-pneu me-1"></i>Pneus</h2>
        ${pneus.length ? pneus.map(p => `<div class="linha clicavel" data-acao="editarLancamento" data-id="${p.m.id}"><div class="meio"><div class="t">${esc(p.pos)} ${seloSt(p.st)}</div>
          <div class="mini">Trocado em ${rotData(p.m.data)}${p.m.km != null ? ' aos ' + p.m.km.toLocaleString('pt-BR') + ' km' : ''}${p.rodado != null ? ' · rodou ' + p.rodado.toLocaleString('pt-BR') + ' km' : ''}${p.vida ? ' de ' + p.vida.toLocaleString('pt-BR') + ' km de vida útil' : ''}</div>
          ${p.pct != null ? `<div class="progress mt-1" style="height:6px"><div class="progress-bar ${p.pct >= 100 ? 'bg-danger' : p.pct >= 85 ? 'bg-warning' : 'bg-success'}" style="width:${p.pct.toFixed(0)}%"></div></div>` : ''}</div></div>`).join('')
          : '<p class="mini mb-0">Registre a troca de pneu como gasto (tipo “Pneu”), com o km, a posição e a vida útil estimada. O aplicativo acompanha o desgaste.</p>'}
      </section></div>
    </div>
    <div class="row g-3 mb-3">
      <div class="col-lg-6"><section class="painel h-100"><h2>Custo por tipo em ${ano}</h2>${tipos.length ? barrasLista(tipos) : '<p class="mini mb-0 vazio-p">Sem gastos no ano.</p>'}</section></div>
      <div class="col-lg-6"><section class="painel h-100"><h2>Custo mês a mês em ${ano}</h2>${barrasMeses(meses, ano)}</section></div>
    </div>
    <div class="row g-3 mb-3">
      <div class="col-lg-7"><section class="painel h-100"><h2><i class="bi bi-fuel-pump me-1"></i>Abastecimentos</h2>
        ${c.abast.length ? `<div class="table-responsive"><table class="table table-sm stack tabela-num align-middle mb-0"><thead><tr><th>Data</th><th class="text-end">Km</th><th class="text-end">Litros</th><th class="text-end">R$/litro</th><th class="text-end">Valor</th><th class="text-end">Consumo</th></tr></thead><tbody>
          ${[...c.abast].reverse().slice(0, 12).map(a => `<tr class="clicavel" data-acao="editarLancamento" data-id="${a.id}"><td>${rotData(a.data)}</td><td class="text-end">${a.km.toLocaleString('pt-BR')}</td><td class="text-end"><span>${fmtMasc('lt', a.litros)}${a.tanque_cheio === 0 ? '' : ' <i class="bi bi-fuel-pump-fill" title="tanque cheio"></i>'}</span></td><td class="text-end">${dinheiro(a.total / a.litros)}</td><td class="text-end">${dinheiro(a.total)}</td><td class="text-end">${c.porId[a.id] ? c.porId[a.id].toFixed(1).replace('.', ',') + ' km/l' : '—'}</td></tr>`).join('')}
        </tbody></table></div><p class="mini mt-2 mb-0">${c.precoMedio ? 'Preço médio: ' + dinheiro(c.precoMedio) + '/litro. ' : ''}O consumo é calculado entre dois abastecimentos com tanque cheio.</p>` : '<p class="mini mb-0">Use “Abastecer” e informe km, litros e se completou o tanque.</p>'}
      </section></div>
      <div class="col-lg-5">${listaFixos}
        ${kms.length ? `<section class="painel mt-3"><h2>Leituras de km</h2>${kms.map(k => `<div class="linha"><div class="meio"><div class="t">${k.km.toLocaleString('pt-BR')} km</div><div class="mini">${rotData(k.data)}</div></div><button class="btn btn-sm btn-outline-secondary" data-acao="editarKm" data-id="${k.id}" aria-label="Editar"><i class="bi bi-pencil"></i></button></div>`).join('')}</section>` : ''}
      </div>
    </div>` + historico;
  }
  if (b.tipo === 'imovel') {
    const totalObra = r2(D.reduce((s, m) => s + m.total, 0));
    const etapas = {}; D.forEach(m => { const k = m.tipo_gasto || 'Outros'; etapas[k] = (etapas[k] || 0) + m.total; });
    const valoriz = b.valor_compra > 0 && b.valor_atual > 0 ? b.valor_atual - b.valor_compra : null;
    const resultado = r2(recAno - gastoAno);
    const rent = b.valor_atual > 0 && recAno > 0 ? resultado / b.valor_atual * 100 : null;
    const aluguel = ['Moro de aluguel', 'Alugado para terceiros'].includes(b.uso);
    let blocoUso = '';
    if (b.uso === 'Em construção') {
      const pct = b.orcamento > 0 ? totalObra / b.orcamento * 100 : null;
      blocoUso = `<section class="painel mb-3"><h2><i class="bi bi-bricks me-1"></i>Obra</h2>
        <div class="row g-2 mb-2"><div class="col-6 col-md-3"><div class="kpi"><span>Orçamento</span><b>${b.orcamento ? dinheiro(b.orcamento) : '—'}</b></div></div>
        <div class="col-6 col-md-3"><div class="kpi"><span>Gasto até agora</span><b class="neg">${dinheiro(totalObra)}</b></div></div>
        <div class="col-6 col-md-3"><div class="kpi"><span>Saldo do orçamento</span><b class="${b.orcamento && b.orcamento - totalObra < 0 ? 'neg' : ''}">${b.orcamento ? dinheiro(b.orcamento - totalObra) : '—'}</b></div></div>
        <div class="col-6 col-md-3"><div class="kpi"><span>Previsão de conclusão</span><b>${b.previsao ? rotMes(b.previsao) : '—'}</b></div></div></div>
        ${pct != null ? `<div class="mini mb-1">${pct.toFixed(0)}% do orçamento já gasto${pct > 100 ? ' — <b class="neg">acima do orçamento</b>' : ''}</div><div class="progress mb-3" style="height:10px"><div class="progress-bar ${pct > 100 ? 'bg-danger' : pct > 85 ? 'bg-warning' : 'bg-success'}" style="width:${Math.min(100, pct).toFixed(0)}%"></div></div>` : '<p class="mini">Informe o orçamento em “Editar” para acompanhar quanto já foi gasto.</p>'}
        <h2 class="h6">Gasto por etapa (desde o início)</h2>${Object.keys(etapas).length ? barrasLista(Object.entries(etapas).sort((a, x) => x[1] - a[1])) : '<p class="mini mb-0">Registre os gastos escolhendo a etapa (fundação, estrutura, elétrica, mão de obra, materiais…).</p>'}
      </section>`;
    }
    if (aluguel) {
      const diasFim = b.contrato_fim ? Math.round((pd(b.contrato_fim) - pd(HOJE)) / 864e5) : null;
      blocoUso = `<section class="painel mb-3"><h2><i class="bi bi-file-earmark-text me-1"></i>Contrato de aluguel</h2>
        <div class="row g-2"><div class="col-6 col-md-4"><div class="kpi"><span>Fim do contrato</span><b class="${diasFim != null && diasFim <= 60 ? 'neg' : ''}">${b.contrato_fim ? rotData(b.contrato_fim) : '—'}</b><span>${diasFim != null ? (diasFim < 0 ? 'vencido' : 'faltam ' + diasFim + ' dias') : 'informe em Editar'}</span></div></div>
        <div class="col-6 col-md-4"><div class="kpi"><span>Reajuste anual</span><b>${b.reajuste_mes ? MESES_LONGOS[b.reajuste_mes - 1] : '—'}</b><span>${esc(b.indice_reajuste || '')}</span></div></div>
        <div class="col-12 col-md-4"><div class="kpi"><span>${b.uso === 'Moro de aluguel' ? 'Aluguel pago' : 'Aluguel recebido'} em ${ano}</span><b class="${b.uso === 'Moro de aluguel' ? 'neg' : 'pos'}">${dinheiro(b.uso === 'Moro de aluguel' ? dAno.filter(m => /aluguel/i.test(m.tipo_gasto || m.descricao)).reduce((s, m) => s + m.total, 0) : recAno)}</b></div></div></div>
        <p class="mini mt-2 mb-0">${b.uso === 'Moro de aluguel' ? 'Cadastre o aluguel em “IPTU / condomínio / fixo” (mensal, tipo “Aluguel pago”).' : 'Cadastre o aluguel recebido no botão “Aluguel recebido”: entra todo mês como renda deste imóvel.'} O aplicativo avisa 60 dias antes do fim do contrato e no mês do reajuste.</p></section>`;
    }
    return cab + `
    <div class="row g-3 mb-3">
      <div class="col-6 col-md-3"><div class="kpi"><span>Valor atual</span><b>${dinheiro(b.valor_atual || b.valor_compra || 0)}</b>${valoriz != null ? `<span class="${valoriz < 0 ? 'neg' : 'pos'}">${valoriz >= 0 ? '+' : ''}${dinheiro(valoriz)} (${(valoriz / b.valor_compra * 100).toFixed(1).replace('.', ',')}%) desde a compra</span>` : ''}</div></div>
      <div class="col-6 col-md-3"><div class="kpi"><span>Custo em ${ano}</span><b class="neg">${dinheiro(gastoAno)}</b><span>média ${dinheiro(gastoAno / mesesComDados)}/mês</span></div></div>
      <div class="col-6 col-md-3"><div class="kpi"><span>Receitas em ${ano}</span><b class="pos">${dinheiro(recAno)}</b><span>aluguel e outras</span></div></div>
      <div class="col-6 col-md-3"><div class="kpi"><span>Resultado em ${ano}</span><b class="${resultado < 0 ? 'neg' : 'pos'}">${dinheiro(resultado)}</b><span>${rent != null ? 'rentabilidade ' + rent.toFixed(2).replace('.', ',') + '% no ano' : 'receitas − custos'}</span></div></div>
    </div>
    ${blocoUso}
    <div class="row g-3 mb-3">
      <div class="col-lg-6"><section class="painel h-100"><h2>Custo por tipo em ${ano}</h2>${tipos.length ? barrasLista(tipos) : '<p class="mini mb-0 vazio-p">Sem gastos no ano.</p>'}</section></div>
      <div class="col-lg-6"><section class="painel h-100"><h2>Custo mês a mês em ${ano}</h2>${barrasMeses(meses, ano)}</section></div>
    </div>
    <div class="row g-3 mb-3"><div class="col-12">${listaFixos}</div></div>
    <section class="painel mb-3"><h2>Dados do imóvel</h2><div class="row g-2 small">
      ${[['Endereço', b.endereco], ['Área', b.area_m2 ? String(b.area_m2).replace('.', ',') + ' m²' : ''], ['Matrícula / cartório', b.matricula], ['Inscrição do IPTU', b.inscricao_iptu], ['Compra', b.data_compra ? rotData(b.data_compra) + (b.valor_compra ? ' · ' + dinheiro(b.valor_compra) : '') : '']].filter(x => x[1]).map(([k, v]) => `<div class="col-sm-6"><span class="mini">${k}</span><div>${esc(v)}</div></div>`).join('') || '<p class="mini mb-0">Complete os dados em “Editar”.</p>'}
    </div></section>` + historico;
  }
  return cab + `<div class="row g-3 mb-3">
      <div class="col-6"><div class="kpi"><span>Valor atual</span><b>${dinheiro(b.valor_atual || b.valor_compra || 0)}</b></div></div>
      <div class="col-6"><div class="kpi"><span>Custo em ${ano}</span><b class="neg">${dinheiro(gastoAno)}</b></div></div></div>
    <div class="row g-3 mb-3"><div class="col-lg-6"><section class="painel h-100"><h2>Custo por tipo em ${ano}</h2>${tipos.length ? barrasLista(tipos) : '<p class="mini mb-0 vazio-p">Sem gastos no ano.</p>'}</section></div><div class="col-lg-6">${listaFixos}</div></div>` + historico;
}

// imóvel: cria/atualiza os fixos de financiamento e aluguel (pago ou recebido); desliga os que não valem mais
function fixosDoImovel(bemId, d) {
  const k = SIT_IMOVEL[d.uso] || 'quitada', mes = ym(HOJE);
  const regras = [
    ['Financiamento', 'D', k === 'financiada' && d.fin_parcela > 0 && d.lancar_auto, () => { const rest = d.fin_total ? Math.max(1, d.fin_total - (d.fin_pagas || 0)) : null; return { descricao: `Financiamento ${d.nome}`, valor: d.fin_parcela, dia: d.fin_dia || 1, categoria_id: catId('Moradia'), fim: rest ? addM(mes, rest - 1) : null }; }],
    ['Aluguel', 'D', k === 'aluguel' && d.aluguel_valor > 0 && d.lancar_auto, () => ({ descricao: `Aluguel ${d.nome}`, valor: d.aluguel_valor, dia: d.aluguel_dia || 1, categoria_id: catId('Moradia'), fim: null })],
    ['Aluguel recebido', 'R', k === 'alugado' && d.aluguel_valor > 0 && d.lancar_auto, () => ({ descricao: `Aluguel recebido ${d.nome}`, valor: d.aluguel_valor, dia: d.aluguel_dia || 1, categoria_id: catId('Aluguel recebido'), fim: null })]];
  regras.forEach(([tg, tp, vale, dados]) => {
    const ex = DB.um('SELECT * FROM assinaturas WHERE bem_id=? AND tipo_gasto=? ORDER BY id DESC LIMIT 1', [bemId, tg]);
    if (!vale) { if (ex && ex.ativo) DB.exec('UPDATE assinaturas SET ativo=0 WHERE id=?', [ex.id]); return; }
    const x = dados(), forma = tp === 'R' ? 'transferencia' : 'debito';
    if (ex) DB.exec('UPDATE assinaturas SET descricao=?, valor=?, dia=?, categoria_id=?, fim=?, conta_id=?, forma=?, cartao_id=NULL, tipo=?, periodo=?, ativo=1 WHERE id=?', [x.descricao, x.valor, x.dia, x.categoria_id, x.fim, d.conta_id, forma, tp, 'mensal', ex.id]);
    else DB.exec('INSERT INTO assinaturas(descricao, valor, forma, conta_id, dia, categoria_id, inicio, fim, ativo, tipo, periodo, bem_id, tipo_gasto) VALUES (?,?,?,?,?,?,?,?,1,?,?,?,?)', [x.descricao, x.valor, forma, d.conta_id, x.dia, x.categoria_id, mes, x.fim, tp, 'mensal', bemId, tg]);
  });
  gerarAssinaturas();
}
function abrirBem(id, tipoNovo) {
  let subNovo = null; if (tipoNovo && tipoNovo.includes(':')) [tipoNovo, subNovo] = tipoNovo.split(':');
  const b = id ? bem(id) : { tipo: tipoNovo || 'veiculo', nome: '', subtipo: subNovo || (SUBTIPOS[tipoNovo || 'veiculo'] || [])[0], uso: 'Casa própria (quitada)', combustivel: 'Flex' };
  const tipo = b.tipo;
  const lemOleo = id ? DB.um("SELECT * FROM lembretes_bem WHERE bem_id=? AND tipo_gasto='Troca de óleo'", [id]) : null;
  const lemRev = id ? DB.um("SELECT * FROM lembretes_bem WHERE bem_id=? AND tipo_gasto='Revisão'", [id]) : null;
  const corpo = `<div class="row g-3">
    ${tipo === 'imovel' ? `<div class="col-12"><label class="form-label">Situação</label><select class="form-select" name="uso">${USOS_IMOVEL.map(x => `<option ${x === b.uso ? 'selected' : ''}>${x}</option>`).join('')}</select></div>` : ''}
    ${campoOutro('subtipo', 'Tipo', [[null, (SUBTIPOS[tipo] || []).filter(x => x !== 'Outro')]], b.subtipo, { col: 'col-sm-6', rotCampo: 'Qual tipo?', ph: tipo === 'veiculo' ? 'Ex.: Quadriciclo' : 'Ex.: Kitnet' })}
    <div class="col-sm-6"><label class="form-label">Nome / apelido</label><input class="form-control" name="nome" required maxlength="40" value="${esc(b.nome)}" placeholder="${tipo === 'veiculo' ? 'Ex.: PCX, Onix' : tipo === 'imovel' ? 'Ex.: Minha casa, Apto centro' : 'Ex.: Notebook'}"></div>
    ${tipo === 'veiculo' ? `
    <div class="col-6 col-sm-4"><label class="form-label">Marca</label><input class="form-control" name="marca" maxlength="30" value="${esc(b.marca || '')}" placeholder="Ex.: Honda"></div>
    <div class="col-6 col-sm-4"><label class="form-label">Modelo</label><input class="form-control" name="modelo" maxlength="40" value="${esc(b.modelo || '')}" placeholder="Ex.: PCX 160"></div>
    <div class="col-6 col-sm-4"><label class="form-label">Ano</label>${campoM('dig', 'ano', b.ano || '', 'maxlength="4" placeholder="2024"')}</div>
    <div class="col-12 col-sm-6"><label class="form-label">Placa</label>${campoPlaca(b.placa)}</div>
    <div class="col-6 col-sm-4"><label class="form-label">Renavam (opcional)</label>${campoM('renavam', 'renavam', b.renavam || '')}</div>
    <div class="col-6 col-sm-4"><label class="form-label">Combustível</label><select class="form-select" name="combustivel">${['Gasolina', 'Etanol', 'Flex', 'Diesel', 'GNV', 'Elétrico', 'Híbrido'].map(x => `<option ${x === b.combustivel ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="col-6 col-sm-4"><label class="form-label">Km na compra / hoje</label>${campoM('km', 'km_inicial', b.km_inicial ?? '', 'maxlength="7"')}</div>
    <div class="col-12"><div class="painel p-3"><div class="fw-semibold small mb-2">Lembretes de manutenção (veja os intervalos no manual do veículo)</div>
      <div class="row g-2"><div class="col-12 col-sm-4 small d-flex align-items-center">Troca de óleo a cada</div><div class="col-6 col-sm-4">${campoM('km', 'oleo_km', lemOleo?.intervalo_km ?? '', 'maxlength="6" placeholder="km"')}</div><div class="col-6 col-sm-4">${campoM('int', 'oleo_meses', lemOleo?.intervalo_meses ?? '', 'maxlength="2" placeholder="meses"')}</div>
      <div class="col-12 col-sm-4 small d-flex align-items-center">Revisão a cada</div><div class="col-6 col-sm-4">${campoM('km', 'rev_km', lemRev?.intervalo_km ?? '', 'maxlength="6" placeholder="km"')}</div><div class="col-6 col-sm-4">${campoM('int', 'rev_meses', lemRev?.intervalo_meses ?? '', 'maxlength="2" placeholder="meses"')}</div></div>
      <div class="mini mt-1">Outros lembretes (corrente, filtro de ar, fluido de freio…) você cria na tela do veículo.</div></div></div>` : ''}
    ${tipo === 'imovel' ? `
    <div class="col-12"><label class="form-label">Endereço</label><input class="form-control" name="endereco" maxlength="150" value="${esc(b.endereco || '')}" placeholder="Rua, número, cidade"></div>
    <div class="col-6 col-sm-4"><label class="form-label">Área (m²)</label>${campoM('n2', 'area_m2', b.area_m2 ?? '')}</div>
    <div class="col-6 col-sm-4" data-sit="quitada financiada obra alugado temporada comercial"><label class="form-label">Matrícula / cartório</label><input class="form-control" name="matricula" maxlength="60" value="${esc(b.matricula || '')}"></div>
    <div class="col-12 col-sm-4 f-iptu"><label class="form-label">Inscrição do IPTU</label><input class="form-control" name="inscricao_iptu" maxlength="40" value="${esc(b.inscricao_iptu || '')}"></div>

    <div class="col-12" data-sit="financiada"><div class="painel"><div class="fw-semibold mb-2"><i class="bi bi-bank2 me-1"></i>Financiamento</div><div class="row g-2">
      ${campoOutro('fin_banco', 'Banco / financiadora', [[null, [...new Set(['Caixa', ...todosBancos()])]]], b.fin_banco, { vazio: '—', rotCampo: 'Nome', col: 'col-12' })}
      <div class="col-6"><label class="form-label">Parcela</label>${campoM('dinheiro', 'fin_parcela', b.fin_parcela ?? '')}</div>
      <div class="col-6"><label class="form-label">Dia do vencimento</label>${campoM('int', 'fin_dia', b.fin_dia ?? '', 'data-min="1" data-max="31" maxlength="2"')}</div>
      <div class="col-6"><label class="form-label">Total de parcelas</label>${campoM('int', 'fin_total', b.fin_total ?? '', 'maxlength="3" placeholder="Ex.: 360"')}</div>
      <div class="col-6"><label class="form-label">Já pagas</label>${campoM('int', 'fin_pagas', b.fin_pagas ?? '', 'maxlength="3" placeholder="Ex.: 24"')}</div>
      <div class="col-12 mini" id="finResumo"></div></div></div></div>

    <div class="col-12" data-sit="obra"><div class="painel"><div class="fw-semibold mb-2"><i class="bi bi-cone-striped me-1"></i>Obra</div><div class="row g-2">
      <div class="col-6"><label class="form-label">Orçamento da obra</label>${campoM('dinheiro', 'orcamento', b.orcamento ?? '')}</div>
      <div class="col-6"><label class="form-label">Previsão de conclusão</label><input class="form-control" name="previsao" type="month" value="${b.previsao || ''}"></div></div></div></div>

    <div class="col-12" data-sit="aluguel alugado"><div class="painel"><div class="fw-semibold mb-2"><i class="bi bi-key me-1"></i><span class="tit-alug">Aluguel</span></div><div class="row g-2">
      <div class="col-6"><label class="form-label lbl-alug-valor">Valor do aluguel</label>${campoM('dinheiro', 'aluguel_valor', b.aluguel_valor ?? '')}</div>
      <div class="col-6"><label class="form-label">Dia do vencimento</label>${campoM('int', 'aluguel_dia', b.aluguel_dia ?? '', 'data-min="1" data-max="31" maxlength="2"')}</div>
      <div class="col-12"><label class="form-label lbl-contraparte">Proprietário / imobiliária</label><input class="form-control" name="contraparte" maxlength="60" value="${esc(b.contraparte || '')}"></div>
      <div class="col-12 col-sm-4"><label class="form-label">Fim do contrato</label><input class="form-control" name="contrato_fim" type="date" value="${b.contrato_fim || ''}"></div>
      <div class="col-6 col-sm-4"><label class="form-label">Mês do reajuste</label><select class="form-select" name="reajuste_mes"><option value="">—</option>${MESES_LONGOS.map((m, i) => `<option value="${i + 1}" ${b.reajuste_mes == i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <div class="col-6 col-sm-4"><label class="form-label">Índice</label><select class="form-select" name="indice_reajuste">${['', 'IGP-M', 'IPCA', 'INPC', 'IVAR'].map(x => `<option value="${x}" ${x === (b.indice_reajuste || '') ? 'selected' : ''}>${x || '—'}</option>`).join('')}</select></div></div></div></div>

    <div class="col-12" data-sit="financiada aluguel alugado"><label class="form-label lbl-conta-im">Conta</label><select class="form-select" name="conta_id">${opcoesContas(b.conta_id || contaPadrao(), x => x.tipo !== 'Benefício')}</select></div>
    <div class="col-12" data-sit="financiada aluguel alugado"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="chkAutoIm" name="lancar_auto" ${b.lancar_auto === 0 ? '' : 'checked'}><label class="form-check-label lbl-auto" for="chkAutoIm">Lançar todo mês automaticamente</label></div></div>` : ''}
    <div class="col-6 col-sm-4 f-valcompra" data-sit="quitada financiada obra alugado temporada comercial"><label class="form-label lbl-vc">Valor de compra</label>${campoM('dinheiro', 'valor_compra', b.valor_compra ?? '')}</div>
    <div class="col-6 col-sm-4 f-valcompra" data-sit="quitada financiada obra alugado temporada comercial"><label class="form-label">Data da compra</label><input class="form-control" name="data_compra" type="date" value="${b.data_compra || ''}"></div>
    <div class="col-12 col-sm-4 f-valatual" data-sit="quitada financiada obra alugado temporada comercial"><label class="form-label">Valor atual estimado</label>${campoM('dinheiro', 'valor_atual', b.valor_atual ?? '')}<div class="mini mt-1">${tipo === 'veiculo' ? 'Dica: consulte a Tabela FIPE.' : tipo === 'imovel' ? 'Estimativa de mercado ou valor venal.' : ''}</div></div>
    <div class="col-12"><label class="form-label">Observação (opcional)</label><input class="form-control" name="observacao" maxlength="200" value="${esc(b.observacao || '')}"></div>
  </div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${id ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i> Excluir</button>' : ''}${id ? btnArquivar('bens', id) : ''}${botoesPadrao('Salvar')}`;
  abrirJanela(id ? 'Editar ' + ROT_TIPO_BEM[tipo].toLowerCase() : 'Novo ' + ROT_TIPO_BEM[tipo].toLowerCase(), corpo, rodape, f => {
    const at = () => {
      if (tipo !== 'imovel') return;
      const k = SIT_IMOVEL[f.uso.value] || 'quitada';
      f.querySelectorAll('[data-sit]').forEach(e => e.classList.toggle('d-none', !e.dataset.sit.split(' ').includes(k)));
      f.querySelector('.lbl-vc').textContent = k === 'obra' ? 'Valor do terreno' : 'Valor de compra';
      f.querySelector('.f-iptu').classList.toggle('col-6', k === 'aluguel'); f.querySelector('.f-iptu').classList.toggle('col-12', k !== 'aluguel');
      const rec = k === 'alugado';
      f.querySelector('.tit-alug').textContent = rec ? 'Aluguel que recebo' : 'Aluguel que pago';
      f.querySelector('.lbl-alug-valor').textContent = rec ? 'Valor recebido' : 'Valor do aluguel';
      f.querySelector('.lbl-contraparte').textContent = rec ? 'Inquilino' : 'Proprietário / imobiliária';
      f.querySelector('.lbl-conta-im').textContent = rec ? 'Recebo na conta' : 'Pago com a conta';
      f.querySelector('.lbl-auto').textContent = k === 'financiada' ? 'Lançar a parcela todo mês automaticamente' : rec ? 'Lançar o aluguel recebido todo mês' : 'Lançar o aluguel todo mês';
      if (k === 'financiada') { const t = int(f.fin_total.value), pg = int(f.fin_pagas.value), pc = num(f.fin_parcela.value); const rest = t > 0 ? Math.max(0, t - (pg || 0)) : 0;
        $('#finResumo').innerHTML = rest ? `Faltam <b>${rest}</b> parcelas${pc > 0 ? ` · ${dinheiro(r2(rest * pc))} a pagar` : ''} · termina em <b>${rotMes(addM(ym(HOJE), rest - 1))}</b>` : ''; }
    };
    aoMudar(at); at();
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      const usado = DB.valor('SELECT (SELECT COUNT(*) FROM lancamentos WHERE bem_id=?)+(SELECT COUNT(*) FROM assinaturas WHERE bem_id=?)', [id, id]);
      if (usado) return arquivar('bens', id);
      if (!confirm('Excluir este bem?')) return;
      await DB.transacao(() => usado ? DB.exec('UPDATE bens SET ativo=0 WHERE id=?', [id]) : (DB.exec('DELETE FROM lembretes_bem WHERE bem_id=?', [id]), DB.exec('DELETE FROM km_registros WHERE bem_id=?', [id]), DB.exec('DELETE FROM bens WHERE id=?', [id])));
      V.bem = null; fecharJanela(); aviso(usado ? 'Bem arquivado.' : 'Bem excluído.'); render();
    };
  }, async f => {
    const g = n => f[n] ? f[n].value.trim() : '';
    const d = { tipo, subtipo: g('subtipo') || null, nome: g('nome'), marca: g('marca') || null, modelo: g('modelo') || null, ano: g('ano') || null, placa: normPlaca(g('placa')) || null, renavam: g('renavam').replace(/\D/g, '') || null,
      combustivel: g('combustivel') || null, km_inicial: f.km_inicial && f.km_inicial.value ? int(f.km_inicial.value) : null, uso: tipo === 'imovel' ? g('uso') : null, endereco: g('endereco') || null,
      area_m2: f.area_m2 && f.area_m2.value ? num(f.area_m2.value) : null, matricula: g('matricula') || null, inscricao_iptu: g('inscricao_iptu') || null,
      orcamento: f.orcamento && num(f.orcamento.value) > 0 ? r2(num(f.orcamento.value)) : null, previsao: g('previsao') || null, contrato_fim: g('contrato_fim') || null,
      reajuste_mes: f.reajuste_mes && f.reajuste_mes.value ? Number(f.reajuste_mes.value) : null, indice_reajuste: g('indice_reajuste') || null,
      valor_compra: num(f.valor_compra.value) > 0 ? r2(num(f.valor_compra.value)) : null, data_compra: g('data_compra') || null, valor_atual: num(f.valor_atual.value) > 0 ? r2(num(f.valor_atual.value)) : null, observacao: g('observacao') || null };
    if (tipo === 'imovel') {
      const k = SIT_IMOVEL[d.uso] || 'quitada', em = (...ks) => ks.includes(k);
      Object.assign(d, {
        aluguel_valor: em('aluguel', 'alugado') && num(f.aluguel_valor.value) > 0 ? r2(num(f.aluguel_valor.value)) : null, aluguel_dia: em('aluguel', 'alugado') ? int(f.aluguel_dia.value) || null : null,
        contraparte: em('aluguel', 'alugado') ? g('contraparte') || null : null,
        fin_banco: em('financiada') ? g('fin_banco') || null : null, fin_parcela: em('financiada') && num(f.fin_parcela.value) > 0 ? r2(num(f.fin_parcela.value)) : null,
        fin_dia: em('financiada') ? int(f.fin_dia.value) || null : null, fin_total: em('financiada') ? int(f.fin_total.value) || null : null, fin_pagas: em('financiada') ? int(f.fin_pagas.value) || 0 : null,
        conta_id: em('financiada', 'aluguel', 'alugado') ? Number(f.conta_id.value) || null : null, lancar_auto: f.lancar_auto.checked ? 1 : 0 });
      if (!em('aluguel', 'alugado')) Object.assign(d, { contrato_fim: null, reajuste_mes: null, indice_reajuste: null });
      if (!em('obra')) Object.assign(d, { orcamento: null, previsao: null });
      if (em('aluguel')) Object.assign(d, { valor_compra: null, data_compra: null, valor_atual: null, matricula: null });
      if (em('financiada') && d.fin_total && d.fin_pagas > d.fin_total) { $('#erro').textContent = 'Parcelas pagas maior que o total.'; return false; }
    }
    if (!d.nome) { $('#erro').textContent = 'Informe o nome.'; return false; }
    if (d.placa && !placaValida(d.placa)) { $('#erro').textContent = 'Placa inválida: Mercosul é ABC1D23 e a antiga é ABC-1234.'; f.placa.focus(); return false; }
    if (d.placa && DB.valor("SELECT COUNT(*) FROM bens WHERE placa=? AND id<>?", [d.placa, id || 0])) { $('#erro').textContent = 'Já existe outro veículo com esta placa.'; return false; }
    const cols = Object.keys(d);
    await DB.transacao(() => {
      let bid = id;
      if (id) {
        DB.exec(`UPDATE bens SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`, [...cols.map(c => d[c]), id]);
        sincronizarFinal(id);
      }
      else bid = DB.exec(`INSERT INTO bens(${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map(c => d[c]));
      if (tipo === 'imovel') fixosDoImovel(bid, d);
      if (tipo === 'veiculo') [['Troca de óleo', 'oleo'], ['Revisão', 'rev']].forEach(([tg, p]) => {
        const km = int(f[p + '_km'].value) || null, ms = int(f[p + '_meses'].value) || null;
        const ex = DB.valor('SELECT id FROM lembretes_bem WHERE bem_id=? AND tipo_gasto=?', [bid, tg]);
        if (km || ms) { if (ex) DB.exec('UPDATE lembretes_bem SET intervalo_km=?, intervalo_meses=? WHERE id=?', [km, ms, ex]); else DB.exec('INSERT INTO lembretes_bem(bem_id, tipo_gasto, intervalo_km, intervalo_meses) VALUES (?,?,?,?)', [bid, tg, km, ms]); }
        else if (ex) DB.exec('DELETE FROM lembretes_bem WHERE id=?', [ex]);
      });
      V.bem = bid;
    });
    V.tela = tipo === 'veiculo' ? 'veiculos' : 'imoveis'; aviso('Salvo.');
  });
}
/* ---------- IPVA e licenciamento (SP) pelo final da placa ----------
   IPVA 2027 (Decreto SP nº 70.960/2026): vence em janeiro no dia do final da placa; à vista em janeiro com 3% de desconto,
   à vista em fevereiro sem desconto, ou parcelado (3 a 5x, de janeiro em diante) no mesmo dia.
   Licenciamento (Detran-SP): vale o mês inteiro do final da placa (motos, carros e camionetes). Confira todo ano. */
const IPVA_SP_OFICIAL = {}; // calendário oficial ainda não confirmado: datas estimadas pelo padrão de SP (edite ou importe o oficial quando sair)
const IPVA_SP_DIA = { 1: 11, 2: 12, 3: 13, 4: 14, 5: 15, 6: 18, 7: 19, 8: 20, 9: 21, 0: 22 };
/* dia do IPVA em janeiro: oficial quando conhecido; senão, estimado pelo padrão de SP
   (10 dias úteis seguidos a partir da 2ª segunda-feira de janeiro, um por final de placa: 1, 2, … 9, 0) */
function calendarioIpvaImportado(ano) { try { const t = cfg('ipva_sp_' + ano, null); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
function diaIpvaSP(ano, final) {
  const imp = calendarioIpvaImportado(ano); if (imp && imp[final] != null) return { dia: imp[final], estimado: false, fonte: 'importado' };
  const of = IPVA_SP_OFICIAL[ano]; if (of) return { dia: of[final], estimado: false, fonte: 'oficial' };
  let d = 1, seg = 0; while (seg < 2) { if (new Date(ano, 0, d).getDay() === 1) seg++; if (seg < 2) d++; }
  const uteis = []; for (let x = d; uteis.length < 10; x++) { const w = new Date(ano, 0, x).getDay(); if (w !== 0 && w !== 6) uteis.push(x); }
  return { dia: uteis[(final === 0 ? 10 : final) - 1], estimado: true };
}
const LIC_SP_PADRAO = { 1: 7, 2: 7, 3: 8, 4: 8, 5: 9, 6: 9, 7: 10, 8: 10, 9: 11, 0: 12 };
// mês do licenciamento por final de placa (pode ser editado na aba IPVA)
const LIC_SP_MES = new Proxy({}, { get: (_, k) => { try { const m = JSON.parse(cfg('lic_sp', 'null')); if (m && m[k] != null) return Number(m[k]); } catch (e) { /* padrão */ } return LIC_SP_PADRAO[k]; } });
// ano exibido na aba: o IPVA vira para o ano seguinte em junho (depois das parcelas de jan a mai)
const anoIpvaAtual = () => Number(HOJE.slice(0, 4)) + (Number(HOJE.slice(5, 7)) >= 6 ? 1 : 0);
const normPlaca = p => String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const placaValida = p => /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(normPlaca(p));
const finalPlaca = placa => { const d = String(placa || '').replace(/\D/g, ''); return d ? Number(d.slice(-1)) : null; };
function abrirIpvaLic(bemId) {
  const b = bem(bemId); if (!b) return;
  const ipva = DB.um("SELECT * FROM assinaturas WHERE bem_id=? AND tipo_gasto='IPVA' ORDER BY id DESC LIMIT 1", [bemId]);
  const lic = DB.um("SELECT * FROM assinaturas WHERE bem_id=? AND tipo_gasto='Licenciamento' ORDER BY id DESC LIMIT 1", [bemId]);
  const fp = finalPlaca(b.placa);
  const anoIpva = Number(HOJE.slice(0, 4)) + 1;
  const corpo = `<div class="row g-3">
    <div class="col-12"><label class="form-label">Placa</label>${campoPlaca(b.placa)}<div class="mini mt-1 final-lido"></div></div>
    <div class="col-12 col-sm-6"><label class="form-label">Pagar com</label><select class="form-select" name="forma"><option value="transferencia">Boleto, Pix ou débito</option>${cartoes().length ? '<option value="credito">Cartão de crédito</option>' : ''}</select></div>
    <div class="col-12 f-conta-ipva"><label class="form-label">Conta</label><select class="form-select" name="conta_id">${opcoesContas(ipva?.conta_id || contaPadrao(), x => x.tipo !== 'Benefício')}</select></div>
    <div class="col-12 f-cartao-ipva"><label class="form-label">Cartão</label><select class="form-select" name="cartao_id">${opcoesCartoes(ipva?.cartao_id || cartaoPadrao())}</select></div>
    <div class="col-12"><div class="painel p-3"><div class="fw-semibold mb-2"><i class="bi bi-bank2 me-1"></i>IPVA ${anoIpva}</div>
      <div class="row g-2"><div class="col-sm-6"><label class="form-label">Valor do IPVA (cheio)</label>${campoM('dinheiro', 'ipva_valor', ipva ? (ipva.parcelas_ano === 1 && ipva.mes === 1 ? r2(ipva.valor / 0.97) : ipva.valor) : '')}</div>
      <div class="col-12"><label class="form-label">Como vai pagar</label><select class="form-select" name="ipva_modo">
        <option value="jan">À vista em jan (−3%)</option><option value="fev">À vista em fev</option>
        <option value="3">3x (jan a mar)</option><option value="4">4x (jan a abr)</option><option value="5">5x (jan a mai)</option><option value="nao">Isento (não pago)</option></select></div></div>
      <div class="mini mt-2">O número de parcelas permitido depende do valor do imposto (em UFESP); confira na Sefaz-SP. Datas do calendário 2027 (Decreto nº 70.960/2026).</div></div></div>
    <div class="col-12"><div class="painel p-3"><div class="fw-semibold mb-2"><i class="bi bi-file-earmark-check me-1"></i>Licenciamento</div>
      <div class="row g-2"><div class="col-sm-6"><label class="form-label">Taxa</label>${campoM('dinheiro', 'lic_valor', lic ? lic.valor : 174.08)}<div class="mini mt-1">R$ 174,08 é o valor de 2026; ajuste quando sair o do ano.</div></div>
      <div class="col-sm-6 d-flex align-items-end"><div class="form-check"><input class="form-check-input" type="checkbox" id="chkLic" name="com_lic" checked><label class="form-check-label" for="chkLic">Lançar o licenciamento todo ano</label></div></div></div></div></div>
  </div><div class="previa mt-3" id="previa"></div><div class="text-danger small mt-2" id="erro"></div>`;
  abrirJanela('IPVA e licenciamento (SP) – ' + b.nome, corpo, botoesPadrao('Salvar'), f => {
    const at = () => {
      const cart = f.forma.value === 'credito';
      f.querySelectorAll('.f-conta-ipva').forEach(e => e.classList.toggle('d-none', cart));
      f.querySelectorAll('.f-cartao-ipva').forEach(e => e.classList.toggle('d-none', !cart));
      const fn = placaValida(f.placa.value) ? finalPlaca(f.placa.value) : null;
      f.querySelector('.final-lido').textContent = fn != null ? 'Final ' + fn : '';
      if (fn == null) { $('#previa').innerHTML = '<span class="mini">Informe a placa.</span>'; return; }
      const di = diaIpvaSP(anoIpva, fn), dia = di.dia, mLic = LIC_SP_MES[fn], v = num(f.ipva_valor.value), modo = f.ipva_modo.value;
      let txt = '';
      if (modo === 'nao') txt = 'IPVA: não será lançado.';
      else if (modo === 'jan') txt = `IPVA: <b>${pad(dia)}/01/${anoIpva}</b> · ${v > 0 ? dinheiro(r2(v * 0.97)) + ' (com 3% de desconto, economia de ' + dinheiro(r2(v * 0.03)) + ')' : 'informe o valor'}`;
      else if (modo === 'fev') txt = `IPVA: <b>${pad(dia)}/02/${anoIpva}</b> · ${v > 0 ? dinheiro(v) : 'informe o valor'}`;
      else txt = `IPVA: ${modo}x de ${v > 0 ? dinheiro(dividir(v, Number(modo), 0)[0]) : '—'}, todo dia <b>${dia}</b>, de janeiro a ${MESES_LONGOS[Number(modo) - 1]} de ${anoIpva}`;
      txt += f.com_lic.checked ? `<br>Licenciamento: até o fim de <b>${MESES_LONGOS[mLic - 1]}</b> de cada ano · ${dinheiro(num(f.lic_valor.value))}` : '';
      $('#previa').innerHTML = txt + (di.estimado ? `<br><span class="mini">Data do IPVA ${anoIpva} estimada pelo padrão de SP; confira quando a Sefaz-SP divulgar.</span>` : '') + '<br><span class="mini">Todo ano o aplicativo lança de novo sozinho, com as datas recalculadas pelo final da placa, e avisa 30 dias antes de cada vencimento.</span>';
    };
    aoMudar(at); at();
  }, async f => {
    const placa = normPlaca(f.placa.value);
    if (!placaValida(placa)) { $('#erro').textContent = 'Placa inválida: Mercosul é ABC1D23 e a antiga é ABC-1234.'; return false; }
    if (DB.valor('SELECT COUNT(*) FROM bens WHERE placa=? AND id<>?', [placa, bemId])) { $('#erro').textContent = 'Já existe outro veículo com esta placa.'; return false; }
    const fn = finalPlaca(placa);
    const modo = f.ipva_modo.value, v = r2(num(f.ipva_valor.value));
    if (modo !== 'nao' && !(v > 0)) { $('#erro').textContent = 'Informe o valor do IPVA (está no boleto ou no site da Sefaz-SP).'; return false; }
    const cart = f.forma.value === 'credito';
    const base = { forma: cart ? 'credito' : 'transferencia', cartao_id: cart ? Number(f.cartao_id.value) || null : null, conta_id: cart ? null : Number(f.conta_id.value) || null,
      categoria_id: catId('Impostos e taxas'), bem_id: bemId, periodo: 'anual', ativo: 1, tipo: 'D', iof_pct: 0, taxa_fixa: 0 };
    const cols = ['tipo', 'descricao', 'valor', 'forma', 'cartao_id', 'conta_id', 'dia', 'categoria_id', 'inicio', 'ativo', 'periodo', 'mes', 'parcelas_ano', 'bem_id', 'tipo_gasto', 'iof_pct', 'taxa_fixa', 'regra', 'regra_param'];
    const salvarFixo = (ex, d) => ex ? DB.exec(`UPDATE assinaturas SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`, [...cols.map(c => d[c]), ex.id]) : DB.exec(`INSERT INTO assinaturas(${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map(c => d[c]));
    let n = 0;
    await DB.transacao(() => {
      if (placa !== b.placa) DB.exec('UPDATE bens SET placa=? WHERE id=?', [placa, bemId]); // a placa fica só no cadastro do veículo
      if (modo === 'nao') { if (ipva) DB.exec('UPDATE assinaturas SET ativo=0 WHERE id=?', [ipva.id]); }
      else {
        const parc = ['jan', 'fev'].includes(modo) ? 1 : Number(modo);
        salvarFixo(ipva, { ...base, regra: 'ipva_sp', regra_param: String(fn), descricao: `IPVA ${b.nome}`, tipo_gasto: 'IPVA', valor: modo === 'jan' ? r2(v * 0.97) : v, dia: diaIpvaSP(anoIpva, fn).dia, mes: modo === 'fev' ? 2 : 1, parcelas_ano: parc, inicio: `${anoIpva}-01` });
      }
      if (f.com_lic.checked) {
        const mLic = LIC_SP_MES[fn], anoAtual = Number(HOJE.slice(0, 4));
        const inicio = `${mLic >= new Date().getMonth() + 1 ? anoAtual : anoAtual + 1}-${pad(mLic)}`;
        salvarFixo(lic, { ...base, regra: 'lic_sp', regra_param: String(fn), descricao: `Licenciamento ${b.nome}`, tipo_gasto: 'Licenciamento', valor: r2(num(f.lic_valor.value)), dia: 31, mes: mLic, parcelas_ano: 1, inicio: lic ? lic.inicio : inicio });
      } else if (lic) DB.exec('UPDATE assinaturas SET ativo=0 WHERE id=?', [lic.id]);
      n = gerarAssinaturas();
    });
    aviso('IPVA e licenciamento cadastrados com as datas do final da placa.');
  });
}
/* lê um calendário de IPVA colado (tabela do site da Sefaz ou de uma notícia): final da placa → dia de janeiro */
function lerCalendarioColado(txt) {
  const t = String(txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ \t\u00a0]+/g, ' ');
  const mapa = {};
  // "final 1: dia 11", "final 1 – 11 de janeiro", "placa final 1 ... 11/01"
  for (const m of t.matchAll(/final\s*(?:de\s*placa\s*)?([0-9])\b[^0-9\n]{0,25}?(\d{1,2})(?=\s*(?:\/\s*0?1\b|de\s*jan|\b))/g)) mapa[m[1]] ??= Number(m[2]);
  // linhas de tabela: "1 | 11/01", "1 11 de janeiro", "1;11"
  t.split(/\n+/).forEach(l => { const m = l.match(/^\s*\|?\s*([0-9])\s*[|;:\t,–-]?\s*(?:dia\s*)?(\d{1,2})\s*(?:\/\s*0?1\b|de\s*janeiro|$|\s|\|)/); if (m && mapa[m[1]] == null) mapa[m[1]] = Number(m[2]); });
  const ok = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].every(f => mapa[f] >= 1 && mapa[f] <= 31);
  return { mapa, ok };
}
const FINAIS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
const metaIpva = ano => { try { return JSON.parse(cfg('ipva_sp_' + ano + '_meta', 'null')); } catch (e) { return null; } };
const anosIpvaImportados = () => DB.todos("SELECT chave FROM config WHERE chave LIKE 'cfg.ipva_sp_%' AND chave NOT LIKE '%_meta'").map(x => Number(x.chave.replace('cfg.ipva_sp_', ''))).filter(Boolean).sort();
const SEM_CURTA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
function abrirColarCalendario(anoIni) {
  const ano0 = Number(anoIni) || Number(HOJE.slice(0, 4)) + (new Date().getMonth() >= 9 ? 1 : 0);
  const atual = calendarioIpvaImportado(ano0) || IPVA_SP_OFICIAL[ano0] || Object.fromEntries(FINAIS.map(x => [x, diaIpvaSP(ano0, x).dia]));
  const editando = !!calendarioIpvaImportado(ano0);
  const corpo = `<div class="row g-3">
    <div class="col-6"><label class="form-label">Ano do IPVA</label>${campoM('dig', 'ano', ano0, 'maxlength="4"')}</div>
    <div class="col-6"><label class="form-label">Arquivo (.csv, .txt)</label><label class="btn btn-outline-secondary w-100 mb-0"><i class="bi bi-file-earmark-arrow-up"></i>Escolher arquivo<input type="file" name="arquivo" accept=".csv,.txt,.tsv,text/plain,text/csv" hidden></label></div>
    <div class="col-12"><label class="form-label">Ou cole a tabela</label><textarea class="form-control" name="texto" rows="4" placeholder="Final 1: dia 11…"></textarea></div>
    <div class="col-12"><div class="fw-semibold small mb-2">Dia de janeiro por final de placa</div>
      <div class="grade-ipva">${FINAIS.map(x => `<label class="cel-ipva"><span>Final ${x}</span>${campoM('int', 'f' + x, atual[x] ?? '', 'data-min="1" data-max="31" maxlength="2" placeholder="dia"')}<small class="sem" data-f="${x}"></small></label>`).join('')}</div></div>
  </div><div class="text-danger small mt-2" id="erro"></div>
  <p class="mini mt-2 mb-0"><a href="https://portal.fazenda.sp.gov.br/servicos/ipva" target="_blank" rel="noopener">Site da Sefaz-SP</a></p>`;
  const rodape = `${editando ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i>Excluir importação</button>' : ''}${botoesPadrao('Salvar calendário')}`;
  let origem = editando ? (metaIpva(ano0)?.origem || 'colado') : 'digitado';
  abrirJanela(anoIni ? `IPVA ${ano0}` : 'Importar calendário do IPVA (SP)', corpo, rodape, f => {
    const semanas = () => { const ano = int(f.ano.value); FINAIS.forEach(x => { const d = int(f['f' + x].value), el = f.querySelector(`.sem[data-f="${x}"]`); el.textContent = ano > 2000 && d >= 1 && d <= 31 ? SEM_CURTA[new Date(ano, 0, d).getDay()] : ''; el.classList.toggle('neg', ano > 2000 && d >= 1 && [0, 6].includes(new Date(ano, 0, d).getDay())); }); };
    const aplicarTexto = (txt, org) => {
      const { mapa } = lerCalendarioColado(txt), n = Object.keys(mapa).length;
      if (n) FINAIS.forEach(x => { if (mapa[x] != null) setM(f['f' + x], mapa[x]); else f['f' + x].value = ''; });
      if (n) origem = org;
      $('#erro').textContent = !txt.trim() ? '' : n === 10 ? '' : `Reconheci ${n} de 10 finais. Complete os que faltam abaixo.`;
      semanas();
    };
    f.texto.addEventListener('input', () => aplicarTexto(f.texto.value, 'colado'));
    f.arquivo.addEventListener('change', async () => { const arq = f.arquivo.files[0]; if (!arq) return; const txt = await arq.text(); f.texto.value = txt.slice(0, 5000); aplicarTexto(txt, 'arquivo ' + arq.name); });
    let anoVisto = ano0;
    aoMudar(e => {
      const ano = int(f.ano.value);
      if (e?.target === f.ano && ano >= 2026 && ano <= 2100 && ano !== anoVisto) { // trocou o ano: mostra o calendário daquele ano (ou deixa em branco)
        anoVisto = ano; const m = calendarioIpvaImportado(ano) || IPVA_SP_OFICIAL[ano] || Object.fromEntries(FINAIS.map(x => [x, diaIpvaSP(ano, x).dia]));
        if (!f.texto.value.trim()) FINAIS.forEach(x => { if (m[x] != null) setM(f['f' + x], m[x]); else f['f' + x].value = ''; });
      }
      semanas();
    }); semanas();
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      if (!confirm(`Excluir o calendário importado de ${ano0}? As datas voltam ao ${IPVA_SP_OFICIAL[ano0] ? 'calendário oficial do aplicativo' : 'cálculo estimado'}.`)) return;
      await DB.transacao(() => { DB.exec('DELETE FROM config WHERE chave IN (?,?)', ['cfg.ipva_sp_' + ano0, 'cfg.ipva_sp_' + ano0 + '_meta']); });
      fecharJanela(); aviso('Importação excluída.'); render();
    };
  }, async f => {
    const ano = int(f.ano.value), mapa = {};
    if (ano < 2026 || ano > 2100) { $('#erro').textContent = 'Informe o ano do IPVA.'; return false; }
    for (const x of FINAIS) { const d = int(f['f' + x].value); if (!(d >= 1 && d <= 31)) { $('#erro').textContent = `Falta o dia do final ${x}.`; f['f' + x].focus(); return false; } mapa[x] = d; }
    if (ano !== ano0 && calendarioIpvaImportado(ano) && !confirm(`Já existe um calendário importado para ${ano}. Substituir?`)) return false;
    await DB.transacao(() => {
      if (editando && ano !== ano0) DB.exec('DELETE FROM config WHERE chave IN (?,?)', ['cfg.ipva_sp_' + ano0, 'cfg.ipva_sp_' + ano0 + '_meta']);
      setCfg('ipva_sp_' + ano, JSON.stringify(mapa));
      setCfg('ipva_sp_' + ano + '_meta', JSON.stringify({ em: HOJE, origem }));
    });
    aviso(`Calendário do IPVA ${ano} salvo. As datas dos seus veículos foram atualizadas.`);
  });
}
function sincronizarFinal(bemId) {
  const fp = finalPlaca(bem(bemId)?.placa); if (fp == null) return;
  DB.exec("UPDATE assinaturas SET regra_param=? WHERE bem_id=? AND regra IN ('ipva_sp','lic_sp')", [String(fp), bemId]);
  DB.exec("UPDATE assinaturas SET mes=? WHERE bem_id=? AND regra='lic_sp'", [LIC_SP_MES[fp], bemId]);
}
function proximoFixo(a) {
  if (!a || !a.ativo) return null;
  for (let i = 0; i < 18; i++) { const k = addM(ym(HOJE), i), p = parcelaDoMes(a, k); if (!p) continue; const d = dataRecorrente(a, k); if (d < HOJE) continue; return { d, p, v: custoAssinatura(a, p.idx, p.n).total }; }
  return null;
}
function infoIpvaVeiculo(b) {
  const ipva = DB.um("SELECT * FROM assinaturas WHERE bem_id=? AND regra='ipva_sp' AND ativo=1 ORDER BY id DESC LIMIT 1", [b.id]);
  const lic = DB.um("SELECT * FROM assinaturas WHERE bem_id=? AND regra='lic_sp' AND ativo=1 ORDER BY id DESC LIMIT 1", [b.id]);
  // sem o fixo ativado, mostra ao menos a data pelo final da placa
  const fp = finalPlaca(b.placa), anoI = anoIpvaAtual(), a1 = Number(HOJE.slice(0, 4));
  const prevIpva = fp != null ? `${pad(diaIpvaSP(anoI, fp).dia)}/01/${anoI}` : null;
  const prevLic = fp != null ? `${MESES_LONGOS[LIC_SP_MES[fp] - 1]} ${LIC_SP_MES[fp] >= Number(HOJE.slice(5, 7)) ? a1 : a1 + 1}` : null;
  const it = (rot, x, prev) => `<div class="ipva-it ${x ? '' : 'prev'}"><span>${rot}</span>${x ? `<b>${rotData(x.d)}</b><small>${dinheiro(x.v)}${x.p.n > 1 ? ` · ${x.p.idx + 1}/${x.p.n}` : ''}</small>` : prev ? `<b>${prev}</b><small><i class="bi bi-plus-circle"></i> toque para lançar o valor</small>` : '<b class="text-secondary">sem placa</b>'}</div>`;
  return `<div class="d-flex gap-2 mt-2 clicavel" data-acao="ipvaLic" data-id="${b.id}" title="IPVA e licenciamento">${it('<i class="bi bi-receipt"></i> Próximo IPVA', proximoFixo(ipva), prevIpva)}${it('<i class="bi bi-file-earmark-check"></i> Próximo licenciamento', proximoFixo(lic), prevLic)}</div>`;
}
const chipAno = a => `<span class="chip-ano"><i class="bi bi-calendar3"></i>${a}</span>`;
function blocoIpvaLic(vs) {
  const a1 = Number(HOJE.slice(0, 4));
  const meusFinais = new Set(vs.map(b => finalPlaca(b.placa)).filter(x => x != null));
  const anoI = anoIpvaAtual();
  const imp = calendarioIpvaImportado(anoI), of = IPVA_SP_OFICIAL[anoI];
  const selo = imp ? '<span class="status st-paga">Importado</span>' : of ? '<span class="status st-paga">Oficial</span>' : '<span class="status st-fechada">Estimado</span>';
  const licEditado = cfg('lic_sp', null) != null;
  const cab = (titulo, acao) => `<div class="d-flex align-items-center gap-2 mb-3"><h2 class="mb-0 d-flex align-items-center gap-2">${titulo}</h2><button type="button" class="btn btn-sm btn-outline-secondary ms-auto" data-acao="${acao}"><i class="bi bi-pencil"></i>Editar</button></div>`;
  return `<div class="row g-3 mt-1">
    <div class="col-lg-6"><section class="painel h-100">${cab(`<i class="bi bi-receipt"></i>IPVA ${chipAno(anoI)}${anoI > a1 ? ' <span class="status st-aberta">próximo</span>' : ''} ${selo}`, 'editarIpvaAno')}
      <div class="grade-ipva">${FINAIS.map(x => { const { dia, estimado } = diaIpvaSP(anoI, x); return `<div class="cel-ipva ${estimado ? 'est' : ''} ${meusFinais.has(x) ? 'meu' : ''}"><span>Final ${x}</span><b>${pad(dia)}/01</b><small>${SEM_CURTA[new Date(anoI, 0, dia).getDay()]}</small></div>`; }).join('')}</div>
    </section></div>
    <div class="col-lg-6"><section class="painel h-100">${cab(`<i class="bi bi-file-earmark-check"></i>Licenciamento ${chipAno(a1)}${licEditado ? ' <span class="status st-paga">Editado</span>' : ''}`, 'editarLic')}
      <div class="grade-ipva">${FINAIS.map(x => { const m = LIC_SP_MES[x], passou = m < Number(HOJE.slice(5, 7)); return `<div class="cel-ipva ${meusFinais.has(x) ? 'meu' : ''} ${passou ? 'passou' : ''}" title="${passou ? 'Já passou em ' + a1 + ': o próximo é em ' + MESES_LONGOS[m - 1] + ' de ' + (a1 + 1) : 'Até ' + diasNoMes(a1, m) + '/' + pad(m) + '/' + a1}"><span>Final ${x}</span><b>${MESES_LONGOS[m - 1].slice(0, 3)}</b><small>${passou ? '<i class="bi bi-check2"></i> passou' : 'até ' + diasNoMes(a1, m)}</small></div>`; }).join('')}</div>
      <div class="mini mt-2"><i class="bi bi-info-circle"></i> Os que já passaram em ${a1} voltam no mesmo mês de ${a1 + 1}.</div>
    </section></div></div>`;
}
function abrirLicCalendario() {
  const corpo = `<div class="grade-ipva">${FINAIS.map(x => `<label class="cel-ipva"><span>Final ${x}</span><select class="form-select form-select-sm text-center" name="m${x}">${MESES_LONGOS.map((m, i) => `<option value="${i + 1}" ${LIC_SP_MES[x] === i + 1 ? 'selected' : ''}>${m.slice(0, 3)}</option>`).join('')}</select></label>`).join('')}</div>`;
  const rodape = `${cfg('lic_sp', null) != null ? '<button type="button" class="btn btn-outline-secondary me-auto" id="btnPadrao"><i class="bi bi-arrow-counterclockwise"></i>Padrão</button>' : ''}${botoesPadrao('Salvar')}`;
  const aplicar = mapa => { setCfg('lic_sp', JSON.stringify(mapa)); FINAIS.forEach(x => DB.exec("UPDATE assinaturas SET mes=? WHERE regra='lic_sp' AND regra_param=?", [mapa[x], String(x)])); };
  abrirJanela('Licenciamento – mês por final de placa', corpo, rodape, () => {
    const bp = $('#btnPadrao');
    if (bp) bp.onclick = async () => { await DB.transacao(() => { aplicar(LIC_SP_PADRAO); DB.exec("DELETE FROM config WHERE chave='cfg.lic_sp'"); }); fecharJanela(); aviso('Licenciamento voltou ao padrão.'); render(); };
  }, async f => {
    const mapa = {}; FINAIS.forEach(x => { mapa[x] = Number(f['m' + x].value); });
    await DB.transacao(() => aplicar(mapa));
    aviso('Licenciamento atualizado.');
  });
}
function abrirLembrete(bemId, id) {
  const l = id ? DB.um('SELECT * FROM lembretes_bem WHERE id=?', [id]) : { bem_id: bemId, tipo_gasto: 'Troca de óleo', ativo: 1 };
  const b = bem(l.bem_id);
  const opts = ['Troca de óleo', 'Revisão', 'Manutenção preventiva', 'Pneu', 'Filtro de ar', 'Filtro de combustível', 'Corrente / relação', 'Correia', 'Fluido de freio', 'Pastilhas de freio', 'Velas', 'Bateria', 'Alinhamento e balanceamento', 'Lavagem'];
  const corpo = `<div class="row g-3">
    <div class="col-12"><label class="form-label">Lembrete de</label><input class="form-control" name="tipo_gasto" list="listaLem" maxlength="40" value="${esc(l.tipo_gasto)}"><datalist id="listaLem">${opts.map(o => `<option value="${o}">`).join('')}</datalist>
      <div class="mini mt-1">O aplicativo procura o último gasto de ${esc(b.nome)} com este mesmo “tipo de gasto” para calcular a próxima vez.</div></div>
    <div class="col-6"><label class="form-label">A cada (km)</label>${campoM('km', 'intervalo_km', l.intervalo_km ?? '', 'maxlength="6"')}</div>
    <div class="col-6"><label class="form-label">ou a cada (meses)</label>${campoM('int', 'intervalo_meses', l.intervalo_meses ?? '', 'maxlength="2"')}</div>
    <div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="chkLemA" name="ativo" ${l.ativo ? 'checked' : ''}><label class="form-check-label" for="chkLemA">Ativo</label></div></div>
  </div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${id ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i> Excluir</button>' : ''}${botoesPadrao('Salvar')}`;
  abrirJanela(id ? 'Editar lembrete' : 'Novo lembrete de manutenção', corpo, rodape, () => {
    const bx = $('#btnExcluir'); if (bx) bx.onclick = async () => { if (!confirm('Excluir este lembrete?')) return; await DB.transacao(() => DB.exec('DELETE FROM lembretes_bem WHERE id=?', [id])); fecharJanela(); render(); };
  }, async f => {
    const tg = f.tipo_gasto.value.trim(), km = int(f.intervalo_km.value) || null, ms = int(f.intervalo_meses.value) || null;
    if (!tg) { $('#erro').textContent = 'Informe o que lembrar.'; return false; }
    if (!km && !ms) { $('#erro').textContent = 'Informe o intervalo em km e/ou meses.'; return false; }
    await DB.transacao(() => id ? DB.exec('UPDATE lembretes_bem SET tipo_gasto=?, intervalo_km=?, intervalo_meses=?, ativo=? WHERE id=?', [tg, km, ms, f.ativo.checked ? 1 : 0, id])
      : DB.exec('INSERT INTO lembretes_bem(bem_id, tipo_gasto, intervalo_km, intervalo_meses, ativo) VALUES (?,?,?,?,?)', [l.bem_id, tg, km, ms, f.ativo.checked ? 1 : 0]));
    aviso('Lembrete salvo.');
  });
}
function abrirKm(bemId, id) {
  const k = id ? DB.um('SELECT * FROM km_registros WHERE id=?', [id]) : { bem_id: bemId, data: HOJE, km: '' };
  const ka = kmAtual(k.bem_id);
  const corpo = `<div class="row g-3"><div class="col-6"><label class="form-label">Data</label><input class="form-control" name="data" type="date" value="${k.data}"></div>
    <div class="col-6"><label class="form-label">Km no painel</label>${campoM('km', 'km', k.km, `maxlength="7" placeholder="${ka ? 'Último: ' + ka.toLocaleString('pt-BR') : ''}"`)}</div></div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${id ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i> Excluir</button>' : ''}${botoesPadrao('Salvar')}`;
  abrirJanela(id ? 'Editar leitura de km' : 'Atualizar km', corpo, rodape, () => {
    const bx = $('#btnExcluir'); if (bx) bx.onclick = async () => { await DB.transacao(() => DB.exec('DELETE FROM km_registros WHERE id=?', [id])); fecharJanela(); render(); };
  }, async f => {
    const km = int(f.km.value); if (!km) { $('#erro').textContent = 'Informe o km.'; return false; }
    await DB.transacao(() => id ? DB.exec('UPDATE km_registros SET data=?, km=? WHERE id=?', [f.data.value || HOJE, km, id]) : DB.exec('INSERT INTO km_registros(bem_id, data, km) VALUES (?,?,?)', [k.bem_id, f.data.value || HOJE, km]));
    aviso('Km atualizado.');
  });
}
function padraoGastoBem(b, tipoGasto) {
  const cs = cartoes();
  return { bem_id: b.id, tipo_gasto: tipoGasto || '', categoria_id: catId(b.tipo === 'veiculo' ? 'Veículos' : b.tipo === 'imovel' ? 'Moradia' : 'Outros') || catId('Outros'), descricao: tipoGasto === 'Combustível' ? 'Abastecimento ' + b.nome : '', forma: cs.length ? 'credito' : 'pix' };
}

/* ============================================================
   A RECEBER (REEMBOLSOS)
   ============================================================ */
function reembolsosPendentes() {
  return DB.todos(`SELECT r.*, l.descricao l_desc, l.data l_data, l.para_quem FROM reembolsos r LEFT JOIN lancamentos l ON l.id=r.lancamento_id WHERE r.status='pendente' ORDER BY r.pessoa, COALESCE(l.data, '') DESC, r.id DESC`);
}
function telaReceber() {
  const pend = reembolsosPendentes(), ano = HOJE.slice(0, 4);
  const receb = DB.todos(`SELECT r.*, l.descricao l_desc, l.data l_data, c.nome conta_nome FROM reembolsos r LEFT JOIN lancamentos l ON l.id=r.lancamento_id LEFT JOIN contas c ON c.id=r.conta_id
    WHERE r.status='recebido' AND substr(r.data_recebido,1,4)=? ORDER BY r.data_recebido DESC, r.id DESC`, [ano]);
  const porPessoa = {}; pend.forEach(r => (porPessoa[r.pessoa] = porPessoa[r.pessoa] || []).push(r));
  const totPend = r2(pend.reduce((s, r) => s + r.valor, 0)), totRec = r2(receb.reduce((s, r) => s + r.valor, 0));
  const desc = r => r.l_desc || r.observacao || 'Valor a receber';
  return `<div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
    <div><h1 class="h4 fw-bold mb-0">A receber</h1><div class="mini">Receitas que ainda vão cair e reembolsos.</div></div>
    <div class="d-flex gap-2"><button class="btn btn-warning btn-sm" data-acao="novaReceitaAReceber"><i class="bi bi-plus-lg"></i>Receita a receber</button><button class="btn btn-outline-secondary btn-sm" data-acao="novoAReceber"><i class="bi bi-plus-lg"></i>Reembolso</button></div></div>
  ${(() => { const rs = pendentes().filter(x => x.tipo === 'R'); if (!rs.length) return ''; const tot = r2(rs.reduce((a, x) => a + x.valor, 0));
    return `<section class="painel mb-3 painel-conf"><div class="d-flex align-items-center mb-2"><h2 class="mb-0"><i class="bi bi-hourglass-split me-1"></i>Receitas a receber</h2><b class="ms-auto pos">${dinheiro(tot)}</b></div>
    ${rs.map(x => `<div class="linha"><div class="ic pos"><i class="bi bi-arrow-down-circle"></i></div><div class="meio clicavel" data-acao="confirmar" data-id="${x.id}"><div class="t">${esc(x.descricao)}</div><div class="mini">${x.data < HOJE ? '<span class="neg">desde ' + rotData(x.data) + '</span>' : x.data === HOJE ? '<b>hoje</b>' : 'previsto ' + rotData(x.data)}${x.de_quem ? ' · de ' + esc(x.de_quem) : ''}${x.conta_nome ? ' · ' + esc(x.conta_nome) : ''}</div></div>
      <div class="text-end flex-none"><div class="fw-bold pos">+ ${dinheiro(x.valor)}</div>${x.data <= HOJE ? `<button class="btn btn-sm btn-outline-success mt-1" data-acao="confirmarRapido" data-id="${x.id}"><i class="bi bi-check2"></i>Recebi</button>` : `<button class="btn btn-sm btn-outline-success mt-1" data-acao="confirmar" data-id="${x.id}"><i class="bi bi-check2"></i>Recebi</button>`}</div></div>`).join('')}</section>`; })()}
  <div class="row g-3 mb-3">
    <div class="col-6"><div class="kpi"><span>Reembolsos pendentes</span><b class="${totPend > 0 ? 'neg' : ''}">${dinheiro(totPend)}</b><span>${Object.keys(porPessoa).length} pessoa(s)</span></div></div>
    <div class="col-6"><div class="kpi"><span>Recebido em ${ano}</span><b class="pos">${dinheiro(totRec)}</b></div></div>
  </div>
  ${Object.keys(porPessoa).length ? Object.entries(porPessoa).map(([p, lista]) => `<section class="painel mb-3">
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2"><h2 class="mb-0"><i class="bi bi-person me-1"></i>${esc(p)} te deve <span class="neg">${dinheiro(lista.reduce((s, r) => s + r.valor, 0))}</span></h2>
      <button class="btn btn-success btn-sm" data-acao="receberPessoa" data-id="${esc(p)}"><i class="bi bi-check2-circle me-1"></i>Recebi tudo</button></div>
    ${lista.map(r => `<div class="linha"><div class="meio clicavel" data-acao="editarReembolso" data-id="${r.id}"><div class="t">${esc(desc(r))}</div><div class="mini">${r.l_data ? rotData(r.l_data) : 'sem gasto ligado'}${r.para_quem ? ' · gasto de ' + esc(r.para_quem) : ''}</div></div>
      <div class="valor fw-semibold">${dinheiro(r.valor)}</div><button class="btn btn-sm btn-outline-success" data-acao="receberItem" data-id="${r.id}">Recebi</button></div>`).join('')}
  </section>`).join('') : '<div class="painel vazio mb-3"><i class="bi bi-emoji-smile"></i><p class="mb-0">Nenhum reembolso pendente.</p></div>'}
  <section class="painel"><h2>Recebidos em ${ano}</h2>
    ${receb.length ? receb.map(r => `<div class="linha clicavel" data-acao="editarReembolso" data-id="${r.id}"><div class="meio"><div class="t">${esc(r.pessoa)} · ${esc(desc(r))}</div><div class="mini">Recebido em ${rotData(r.data_recebido)}${r.conta_nome ? ' na ' + esc(r.conta_nome) : ''}</div></div><div class="valor pos">+ ${dinheiro(r.valor)}</div></div>`).join('') : '<p class="mini mb-0">Nada recebido neste ano.</p>'}
  </section>`;
}
/* marca reembolsos como recebidos: cria uma entrada (receita) na conta escolhida */
function abrirReceber(ids) {
  const itens = ids.map(id => DB.um('SELECT r.*, l.descricao l_desc FROM reembolsos r LEFT JOIN lancamentos l ON l.id=r.lancamento_id WHERE r.id=?', [id])).filter(Boolean);
  if (!itens.length) return;
  const total = r2(itens.reduce((s, r) => s + r.valor, 0)), pessoa = itens[0].pessoa;
  const corpo = `<p><b>${esc(pessoa)}</b> pagou ${itens.length > 1 ? itens.length + ' itens' : '“' + esc(itens[0].l_desc || itens[0].observacao || 'valor a receber') + '”'}: <b class="pos">${dinheiro(total)}</b></p>
    <div class="row g-3"><div class="col-6"><label class="form-label">Data em que recebeu</label><input class="form-control" name="data" type="date" value="${HOJE}"></div>
    <div class="col-6"><label class="form-label">Como recebeu</label><select class="form-select" name="forma"><option value="pix">Pix</option><option value="transferencia">Transferência / depósito</option><option value="dinheiro">Dinheiro</option></select></div>
    <div class="col-12"><label class="form-label">Entrou em</label><select class="form-select" name="conta_id">${opcoesContas(contaPadrao(), x => x.tipo !== 'Benefício')}</select></div></div>
    <div class="text-danger small mt-2" id="erro"></div>`;
  abrirJanela('Registrar recebimento', corpo, botoesPadrao('Confirmar recebimento'), null, async f => {
    const cid = Number(f.conta_id.value) || null;
    await DB.transacao(() => {
      const lid = inserirLancamento({ tipo: 'R', descricao: `Reembolso – ${pessoa}${itens.length === 1 && itens[0].l_desc ? ': ' + itens[0].l_desc : ''}`, valor: total, data: f.data.value || HOJE, categoria_id: catId('Reembolso'), forma: f.forma.value, conta_id: cid, cartao_id: null, parcelas: 1, juros_mes: 0, observacao: itens.length > 1 ? itens.map(r => r.l_desc || r.observacao).filter(Boolean).join('; ').slice(0, 200) : null });
      itens.forEach(r => DB.exec("UPDATE reembolsos SET status='recebido', data_recebido=?, conta_id=?, receita_id=? WHERE id=?", [f.data.value || HOJE, cid, lid, r.id]));
    });
    aviso(`Recebido de ${pessoa}: ${dinheiro(total)}.`);
  });
}
function abrirReembolso(id) {
  const r = id ? DB.um('SELECT r.*, l.descricao l_desc, l.data l_data FROM reembolsos r LEFT JOIN lancamentos l ON l.id=r.lancamento_id WHERE r.id=?', [id]) : { pessoa: '', valor: '', status: 'pendente' };
  const pessoas = pessoasConhecidas(), rec = r.status === 'recebido';
  const corpo = `${r.l_desc ? `<div class="alert alert-secondary py-2 small">Ligado ao gasto “${esc(r.l_desc)}” de ${rotData(r.l_data)}.</div>` : ''}
    ${rec ? `<div class="alert alert-success py-2 small">Recebido em ${rotData(r.data_recebido)}. Para mudar o valor ou a pessoa, primeiro desfaça o recebimento.</div>` : ''}
    <div class="row g-3"><div class="col-sm-6"><label class="form-label">Quem deve</label>${selectPessoa('pessoa', r.pessoa, rec ? 'disabled' : '')}</div>
    <div class="col-sm-6"><label class="form-label">Valor</label>${campoM('dinheiro', 'valor', r.valor, rec ? 'disabled' : '')}</div>
    ${r.lancamento_id ? '' : `<div class="col-12"><label class="form-label">Do que se trata</label><input class="form-control" name="observacao" maxlength="120" value="${esc(r.observacao || '')}" placeholder="Ex.: empréstimo, conta dividida" ${rec ? 'disabled' : ''}></div>`}</div>
    <div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${id ? `<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir">${rec ? '<i class="bi bi-arrow-counterclockwise"></i> Desfazer recebimento' : '<i class="bi bi-trash"></i> Excluir'}</button>` : ''}${rec ? '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Fechar</button>' : botoesPadrao('Salvar')}`;
  abrirJanela(id ? (rec ? 'Reembolso recebido' : 'Editar valor a receber') : 'Novo valor a receber', corpo, rodape, () => {
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      if (rec) {
        const junto = DB.valor('SELECT COUNT(*) FROM reembolsos WHERE receita_id=?', [r.receita_id]);
        if (!confirm(`Desfazer o recebimento? A entrada de dinheiro${junto > 1 ? ` (que cobre ${junto} reembolsos, todos voltam a pendente)` : ''} será removida.`)) return;
        await DB.transacao(() => { DB.exec("UPDATE reembolsos SET status='pendente', data_recebido=NULL, conta_id=NULL WHERE receita_id=?", [r.receita_id]); if (r.receita_id) { DB.exec('UPDATE reembolsos SET receita_id=NULL WHERE receita_id=?', [r.receita_id]); excluirLancamentoBD(r.receita_id); } });
        fecharJanela(); aviso('Recebimento desfeito.'); render(); return;
      }
      if (!confirm('Excluir este valor a receber?')) return;
      await DB.transacao(() => DB.exec('DELETE FROM reembolsos WHERE id=?', [id]));
      fecharJanela(); aviso('Excluído.'); render();
    };
  }, rec ? null : async f => {
    const pessoa = f.pessoa.value.replace('__nova', '').trim(), v = r2(num(f.valor.value));
    if (!pessoa) { $('#erro').textContent = 'Informe quem deve.'; return false; }
    if (!(v > 0)) { $('#erro').textContent = 'Informe o valor.'; return false; }
    await DB.transacao(() => id ? DB.exec('UPDATE reembolsos SET pessoa=?, valor=?, observacao=COALESCE(?, observacao) WHERE id=?', [pessoa, v, f.observacao ? f.observacao.value.trim() || null : null, id])
      : DB.exec("INSERT INTO reembolsos(pessoa, valor, status, observacao) VALUES (?,?, 'pendente', ?)", [pessoa, v, f.observacao.value.trim() || null]));
    aviso('Salvo.');
  });
}

/* ============================================================
   GASTOS POR CATEGORIA
   ============================================================ */
/* tudo o que saiu em cada mês: contas pela data, cartões pelo mês de vencimento da fatura */
function itensDeGasto(meses) {
  const out = [], set = new Set(meses);
  const reembPorLanc = {}; DB.todos('SELECT lancamento_id, SUM(valor) v FROM reembolsos WHERE lancamento_id IS NOT NULL GROUP BY lancamento_id').forEach(x => { reembPorLanc[x.lancamento_id] = x.v; });
  const totalLanc = {}; DB.todos("SELECT lancamento_id, SUM(valor) v FROM parcelas WHERE tipo='D' AND lancamento_id IS NOT NULL GROUP BY lancamento_id").forEach(x => { totalLanc[x.lancamento_id] = x.v; });
  const add = (p, mes) => {
    if (p.renegociacao_id) return;
    const sinal = p.tipo === 'D' ? 1 : -1;
    const red = p.tipo === 'D' && p.lancamento_id && reembPorLanc[p.lancamento_id] ? Math.min(p.valor, reembPorLanc[p.lancamento_id] * p.valor / (totalLanc[p.lancamento_id] || p.valor)) : 0;
    out.push({ mes, cat: p.cat_nome || 'Sem categoria', desc: p.descricao, valor: sinal * p.valor, reemb: red, data: p.data, lancamento_id: p.lancamento_id, para_quem: p.para_quem || null, origem: p.origem });
  };
  const q = `SELECT p.*, c.nome cat_nome, l.para_quem FROM parcelas p LEFT JOIN categorias c ON c.id=p.categoria_id LEFT JOIN lancamentos l ON l.id=p.lancamento_id`;
  meses.forEach(M => {
    DB.todos(q + ` WHERE p.origem='conta' AND p.tipo='D' AND p.pendente=0 AND substr(p.data,1,7)=?`, [M]).forEach(p => add(p, M));
    todosCartoes().forEach(c => DB.todos(q + ` WHERE p.origem='cartao' AND p.cartao_id=? AND p.fatura=?`, [c.id, faturaQueVenceEm(c, M)]).forEach(p => add(p, M)));
  });
  // juros de renegociação/rotativo (só a parte que é juro, sem repetir a compra original)
  DB.todos('SELECT p.*, r.tipo rt, r.saldo, r.entrada, r.valor_parcela, r.parcelas n, r.cartao_id rc FROM parcelas p JOIN renegociacoes r ON r.id=p.renegociacao_id').forEach(p => {
    const c = p.cartao_id ? cartao(p.cartao_id) : null;
    const mes = p.origem === 'cartao' && c ? ym(vencimento(c, p.fatura)) : ym(p.data);
    if (!set.has(mes)) return;
    const juro = p.rt === 'rotativo' ? p.valor_parcela - p.saldo : (p.valor_parcela * p.n - (p.saldo - p.entrada)) / p.n;
    if (juro > 0) out.push({ mes, cat: 'Juros e encargos', desc: p.descricao + ' (juros)', valor: r2(juro), reemb: 0, data: p.data, lancamento_id: null, para_quem: null, origem: p.origem });
  });
  return out;
}
const PERIODOS_G = [['1', 'Mês'], ['3', '3 meses'], ['6', '6 meses'], ['12', '12 meses'], ['ano', 'Ano']];
function mesesDoPeriodo(per, fim) {
  if (per === 'ano') { const y = fim.slice(0, 4); const n = Number(fim.slice(5, 7)); return Array.from({ length: n }, (_, i) => `${y}-${pad(i + 1)}`); }
  const n = Number(per); return Array.from({ length: n }, (_, i) => addM(fim, i - n + 1));
}
function filtrarPessoa(itens) {
  const f = V.gPessoa || 'eu';
  if (f === 'todos') return itens;
  if (f === 'eu') return itens.filter(x => !x.para_quem);
  return itens.filter(x => x.para_quem === f);
}
function telaGastos() {
  const per = V.gPer || '1', meses = mesesDoPeriodo(per, V.mes);
  const antFim = addM(meses[0], -1), mesesAnt = per === 'ano' ? meses.map(m => addM(m, -12)) : mesesDoPeriodo(per === 'ano' ? '12' : per, antFim);
  const liq = V.gLiq !== false;
  const val = x => x.valor - (liq ? x.reemb : 0);
  const itens = filtrarPessoa(itensDeGasto(meses)), ant = filtrarPessoa(itensDeGasto(mesesAnt));
  const agrupar = L => { const g = {}; L.forEach(x => { g[x.cat] = (g[x.cat] || 0) + val(x); }); return g; };
  const g = agrupar(itens), ga = agrupar(ant);
  const cats = Object.entries(g).filter(x => x[1] > 0.004).sort((a, b) => b[1] - a[1]);
  const total = r2(cats.reduce((s, x) => s + x[1], 0)), totalAnt = r2(Object.values(ga).filter(v => v > 0).reduce((s, v) => s + v, 0));
  const nMeses = meses.length, maxC = Math.max(1, ...cats.map(x => x[1]));
  const var_ = (a, b) => b > 0.004 ? (a - b) / b * 100 : null;
  const vTot = var_(total, totalAnt);
  // onde mais gasta (por estabelecimento)
  const est = {}; itens.forEach(x => { const k = baseDesc(x.desc) || x.desc; if (!est[k]) est[k] = { nome: String(x.desc).replace(/\s*\(\d+\/\d+\)\s*$/, '').replace(/\s*[-–]?\s*parc(?:ela)?\.?\s*\d+\s*(?:\/|de)\s*\d+/i, '').trim(), v: 0, n: 0 }; est[k].v += val(x); est[k].n++; });
  const tops = Object.values(est).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 10);
  const pessoas = [...new Set(itensDeGasto(meses).map(x => x.para_quem).filter(Boolean))];
  const porPessoa = {}; itensDeGasto(meses).forEach(x => { const k = x.para_quem || rotuloEu(); porPessoa[k] = (porPessoa[k] || 0) + val(x); });
  const rot = per === '1' ? rotMesLongo(V.mes) : per === 'ano' ? `${V.mes.slice(0, 4)} (até ${rotMes(V.mes)})` : `${rotMes(meses[0])} a ${rotMes(meses[meses.length - 1])}`;
  return `<div class="mb-3"><h1 class="h4 fw-bold mb-0">Gastos por categoria</h1><div class="mini">${esc(rot)} · cartões contam no mês em que a fatura vence${liq ? ' · já descontando reembolsos' : ''}</div></div>
  <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
    <div class="seg" role="group" aria-label="Período">${PERIODOS_G.map(([v, n]) => `<button type="button" class="seg-btn ${per === v ? 'ativo' : ''}" data-acao="gPer" data-id="${v}" aria-pressed="${per === v}">${n}</button>`).join('')}</div>
    <select class="form-select form-select-sm w-auto" id="gPessoa" aria-label="De quem"><option value="eu" ${(V.gPessoa || 'eu') === 'eu' ? 'selected' : ''}>Só meus gastos (${esc(titular().split(' ')[0])})</option><option value="todos" ${V.gPessoa === 'todos' ? 'selected' : ''}>Todos (meus e de outras pessoas)</option>${pessoas.map(p => `<option value="${esc(p)}" ${V.gPessoa === p ? 'selected' : ''}>Só de ${esc(p)}</option>`).join('')}</select>
    <div class="form-check form-switch mb-0"><input class="form-check-input" type="checkbox" role="switch" id="gLiq" ${liq ? 'checked' : ''}><label class="form-check-label small" for="gLiq">Descontar reembolsos</label></div>
  </div>
  <div class="row g-3 mb-3">
    <div class="col-6 col-md-3"><div class="kpi"><span>Total gasto</span><b class="neg">${dinheiro(total)}</b>${vTot != null ? `<span class="${vTot > 0 ? 'neg' : 'pos'}">${vTot > 0 ? '▲' : '▼'} ${Math.abs(vTot).toFixed(0)}% vs período anterior</span>` : ''}</div></div>
    <div class="col-6 col-md-3"><div class="kpi"><span>Média por mês</span><b>${dinheiro(total / nMeses)}</b></div></div>
    <div class="col-12 col-md-6"><div class="destaque destaque-fig h-100 py-2 px-3" style="--cc:${cats.length ? corCategoria(cats[0][0]) : '#3d9bd6'}">${cats.length ? `<span class="fig-grande"><i class="bi ${iconeCategoria(cats[0][0])}"></i></span>` : ''}<div class="fig-txt"><div class="small fw-semibold"><i class="bi bi-trophy-fill me-1"></i>Onde você mais gasta</div>${cats.length ? `<div class="fs-4 fw-bold">${esc(cats[0][0])}</div><div>${dinheiro(cats[0][1])} · ${(cats[0][1] / total * 100).toFixed(0)}% do total</div>
      <div class="fig-pct"><span style="width:${(cats[0][1] / total * 100).toFixed(1)}%"></span></div>` : '<div>Sem gastos no período.</div>'}</div><i class="bi ${cats.length ? iconeCategoria(cats[0][0]) : 'bi-pie-chart'} fig-marca"></i></div></div>
  </div>
  <div class="row g-3">
    <div class="col-lg-7"><section class="painel h-100"><h2>Categorias que mais pesam</h2>
      ${cats.length ? cats.map(([n, v], i) => { const vr = var_(v, ga[n] || 0); return `<div class="linha clicavel" data-acao="detalheCategoria" data-id="${esc(n)}">
        <div class="position-relative">${icCat(n, 40)}<span class="rank-cat">${i + 1}º</span></div>
        <div class="meio"><div class="d-flex justify-content-between gap-2"><span class="t">${esc(n)}</span><span class="valor fw-semibold">${dinheiro(v)}</span></div>
          <div class="trilho-cat my-1"><div style="--bc:${corCategoria(n)};width:${(v / maxC * 100).toFixed(1)}%"></div></div>
          <div class="mini d-flex justify-content-between gap-2 flex-wrap"><span>${(v / total * 100).toFixed(1).replace('.', ',')}% do total${nMeses > 1 ? ' · ' + dinheiro(v / nMeses) + '/mês' : ''}</span><span class="${vr == null ? '' : vr > 0 ? 'neg' : 'pos'}">${vr == null ? 'novo no período' : (vr > 0 ? '▲ ' : '▼ ') + Math.abs(vr).toFixed(0) + '% vs anterior'}</span></div></div></div>`; }).join('')
        : '<p class="mini mb-0 vazio-p">Nenhum gasto no período.</p>'}
    </section></div>
    <div class="col-lg-5">
      <section class="painel mb-3"><h2>Onde mais gastou</h2>${tops.length ? tops.map((x, i) => `<div class="linha"><div class="ic ic-rank" style="--rc:${['#f59f00', '#868e96', '#c0763b', '#3d9bd6', '#3d9bd6'][i] || '#3d9bd6'}">${i < 3 ? '<i class="bi bi-trophy-fill"></i>' : i + 1}</div><div class="meio"><div class="t">${esc(x.nome)}</div><div class="mini">${x.n} lançamento(s)</div></div><div class="valor">${dinheiro(x.v)}</div></div>`).join('') : '<p class="mini mb-0">—</p>'}</section>
      ${Object.keys(porPessoa).length > 1 ? `<section class="painel"><h2>Por pessoa</h2>${barrasLista(Object.entries(porPessoa).sort((a, b) => b[1] - a[1]))}<p class="mini mt-2 mb-0">Gastos que você pagou para outras pessoas (ex.: o Wellhub do seu pai).</p></section>` : ''}
    </div>
  </div>`;
}
function detalheCategoria(nome) {
  const per = V.gPer || '1', meses = mesesDoPeriodo(per, V.mes), liq = V.gLiq !== false;
  const itens = filtrarPessoa(itensDeGasto(meses)).filter(x => x.cat === nome).map(x => ({ ...x, v: x.valor - (liq ? x.reemb : 0) })).sort((a, b) => b.v - a.v);
  const porMes = meses.map(m => [m, r2(itens.filter(x => x.mes === m).reduce((s, x) => s + x.v, 0))]);
  const max = Math.max(1, ...porMes.map(x => x[1]));
  const corpo = `${meses.length > 1 ? porMes.map(([m, v]) => `<div class="barra"><span>${rotMes(m)}</span><div class="trilho"><div class="enche" style="--bc:${corEscala(v / max)};width:${(v / max * 100).toFixed(1)}%"></div></div><span class="valor">${dinheiro(v)}</span></div>`).join('') + '<hr>' : ''}
    ${itens.map(x => `<div class="linha ${x.lancamento_id ? 'clicavel' : ''}" ${x.lancamento_id ? `data-acao="editarLancamentoDeModal" data-id="${x.lancamento_id}"` : ''}><div class="meio"><div class="t">${esc(x.desc)}</div><div class="mini">${rotData(x.data)}${x.para_quem ? ' · de ' + esc(x.para_quem) : ''}${x.reemb && liq ? ' · reembolso ' + dinheiro(x.reemb) : ''}</div></div><div class="valor ${x.v < 0 ? 'pos' : ''}">${dinheiro(x.v)}</div></div>`).join('') || '<p class="mini">Nada.</p>'}`;
  abrirJanela(nome + ' · ' + dinheiro(itens.reduce((s, x) => s + x.v, 0)), corpo, '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Fechar</button>', null, null);
}

/* ============================================================
   NOTIFICAÇÕES
   ============================================================ */
const cfg = (k, padrao) => { const v = DB.valor('SELECT valor FROM config WHERE chave=?', ['cfg.' + k]); return v == null ? padrao : v; };
const setCfg = (k, v) => DB.exec('INSERT OR REPLACE INTO config(chave, valor) VALUES (?,?)', ['cfg.' + k, String(v)]);
const diasEntre = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
function gerarNotificacoes() {
  const N = [], dFat = Number(cfg('dias_fatura', 5)), limPct = Number(cfg('limite_pct', 80)), saldoMin = Number(cfg('saldo_benef_min', 50));
  const add = (chave, nivel, icone, titulo, texto, acao) => N.push({ chave, nivel, icone, titulo, texto, acao });
  // faturas (cartão arquivado continua avisando enquanto tiver fatura a pagar)
  cartoesVivos().forEach(c => {
    const k0 = faturaDaCompra(c, HOJE);
    [-2, -1, 0].forEach(d => {
      const f = infoFatura(c, addM(k0, d));
      if (f.total <= 0 || ['renegociada', 'rotativo', 'paga'].includes(f.status)) return;
      const dias = diasEntre(HOJE, f.vence);
      if (f.status === 'vencida') add(`fat-venc-${c.id}-${f.k}`, 'perigo', 'bi-exclamation-octagon', `Fatura ${c.nome} vencida`, `Venceu em ${rotData(f.vence)} · em aberto ${dinheiro(f.resta)}. Pague ou renegocie para evitar juros.`, { tela: 'cartoes', cartao: c.id, fatura: f.k });
      else if (dias >= 0 && dias <= dFat) add(`fat-prox-${c.id}-${f.k}`, 'aviso', 'bi-credit-card', `Fatura ${c.nome} vence ${dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : 'em ' + dias + ' dias'}`, `${dinheiro(f.resta)} até ${rotData(f.vence)}.`, { tela: 'cartoes', cartao: c.id, fatura: f.k });
      else if (HOJE >= f.fecha && diasEntre(f.fecha, HOJE) <= 3) add(`fat-fech-${c.id}-${f.k}`, 'info', 'bi-receipt', `Fatura ${c.nome} fechou`, `Total ${dinheiro(f.total)} · vence em ${rotData(f.vence)}.`, { tela: 'cartoes', cartao: c.id, fatura: f.k });
    });
    const u = usadoCartao(c);
    if (c.ativo && c.limite > 0 && u / c.limite * 100 >= limPct) add(`lim-${c.id}-${ym(HOJE)}`, 'aviso', 'bi-speedometer2', `Limite do ${c.nome} em ${Math.round(u / c.limite * 100)}%`, `Disponível: ${dinheiro(c.limite - u)} (inclui parcelas futuras).`, { tela: 'cartoes', cartao: c.id });
    // última parcela na fatura atual
    DB.todos("SELECT descricao FROM parcelas WHERE origem='cartao' AND cartao_id=? AND fatura=? AND total_parcelas>1 AND numero=total_parcelas", [c.id, k0]).forEach(p => add(`ult-${c.id}-${k0}-${baseDesc(p.descricao)}`, 'info', 'bi-check2-all', 'Última parcela', `${p.descricao} termina na fatura de ${rotMes(k0)} do ${c.nome}.`, { tela: 'cartoes', cartao: c.id, fatura: k0 }));
  });
  // contas e benefícios (arquivadas só se ainda tiverem saldo)
  contasNosTotais().forEach(a => {
    const s = saldoConta(a.id);
    if (s < 0) add(`neg-${a.id}-${HOJE}`, 'perigo', 'bi-dash-circle', `${a.nome} no negativo`, `Saldo de hoje: ${dinheiro(s)}.`, { tela: 'contas' });
    else if (a.tipo === 'Benefício' && s < saldoMin) add(`benef-${a.id}-${ym(HOJE)}`, 'aviso', 'bi-basket2', `Saldo baixo no ${a.nome}`, `Restam ${dinheiro(s)} no benefício.`, { tela: 'contas' });
  });
  // lançados sozinhos que ainda precisam da sua confirmação
  pendentes(HOJE).forEach(l => add(`conf-${l.id}`, l.data < HOJE ? 'aviso' : 'info', 'bi-hourglass-split', `${l.tipo === 'R' ? 'Confirme o recebimento' : 'Confirme o pagamento'}`, `${l.descricao}: ${dinheiro(l.valor)} previsto para ${rotData(l.data)}. Só entra no saldo depois de confirmar.`, { tela: 'painel' }));
  // retornos de consulta/exame
  DB.todos('SELECT * FROM saude_eventos WHERE retorno IS NOT NULL AND retorno>=? AND retorno<=?', [HOJE, addDias(HOJE, 3)]).forEach(x => add(`ret-${x.id}-${x.retorno}`, 'info', 'bi-calendar-heart', `Retorno ${diasEntre(HOJE, x.retorno) === 0 ? 'hoje' : 'em ' + diasEntre(HOJE, x.retorno) + ' dia(s)'}`, `${x.descricao}${x.profissional ? ' – ' + x.profissional : ''} em ${rotData(x.retorno)}.`, { tela: 'saude' }));
  // vencimentos em conta (Pix parcelado, boletos) nos próximos 3 dias
  DB.todos("SELECT p.descricao, p.valor, p.data FROM parcelas p WHERE p.origem='conta' AND p.tipo='D' AND p.data>=? AND p.data<=?", [HOJE, addDias(HOJE, 3)]).forEach(p => add(`conta-${p.data}-${baseDesc(p.descricao)}-${p.valor}`, 'info', 'bi-calendar-check', `${diasEntre(HOJE, p.data) === 0 ? 'Hoje' : 'Em ' + diasEntre(HOJE, p.data) + ' dia(s)'}: ${p.descricao}`, `${dinheiro(p.valor)} sai da conta em ${rotData(p.data)}.`, { tela: 'lancamentos' }));
  // fixos: próximas cobranças (anuais 30 dias antes, mensais 2 dias)
  DB.todos("SELECT * FROM assinaturas WHERE ativo=1 AND tipo='D'").forEach(a => {
    for (const k of [ym(HOJE), addM(ym(HOJE), 1)]) {
      const p = parcelaDoMes(a, k); if (!p) continue;
      const d = dataRecorrente(a, k), dias = diasEntre(HOJE, d), lim = a.periodo === 'anual' ? 30 : 2;
      if (dias >= 0 && dias <= lim) add(`fixo-${a.id}-${k}`, a.periodo === 'anual' ? 'aviso' : 'info', a.periodo === 'anual' ? 'bi-calendar-event' : 'bi-calendar2-check', `${a.descricao}${p.n > 1 ? ` (${p.idx + 1}/${p.n})` : ''} ${dias === 0 ? 'vence hoje' : 'em ' + dias + ' dia(s)'}`, `${dinheiro(custoAssinatura(a, p.idx, p.n).total)} em ${rotData(d)}.`, { tela: 'assinaturas' });
    }
  });
  // salário / renda que caiu hoje
  DB.todos("SELECT l.descricao, l.valor FROM lancamentos l JOIN assinaturas a ON a.id=l.assinatura_id WHERE a.tipo='R' AND l.data=?", [HOJE]).forEach(l => add(`renda-${HOJE}-${baseDesc(l.descricao)}`, 'info', 'bi-cash-coin', 'Dinheiro entrando hoje', `${l.descricao}: + ${dinheiro(l.valor)}.`, { tela: 'assinaturas' }));
  // reembolsos pendentes há mais de 30 dias
  const atras = {}; reembolsosPendentes().forEach(r => { if (!r.l_data || diasEntre(r.l_data, HOJE) > 30) atras[r.pessoa] = (atras[r.pessoa] || 0) + r.valor; });
  Object.entries(atras).forEach(([p, v]) => add(`reemb-${p}-${ym(HOJE)}`, 'aviso', 'bi-arrow-return-left', `${p} te deve ${dinheiro(v)}`, 'Reembolsos pendentes há mais de 30 dias.', { tela: 'receber' }));
  // veículos: manutenção e pneus; imóveis: contrato e reajuste
  bens().forEach(b => {
    if (b.tipo === 'veiculo') {
      DB.todos('SELECT * FROM lembretes_bem WHERE bem_id=? AND ativo=1', [b.id]).forEach(l => { const s = statusLembrete(b, l); if (['vencido', 'proximo'].includes(s.st)) add(`lem-${l.id}-${s.proxKm || ''}-${s.proxData || ''}`, s.st === 'vencido' ? 'perigo' : 'aviso', 'bi-tools', `${l.tipo_gasto} ${s.st === 'vencido' ? 'atrasada' : 'chegando'} – ${b.nome}`, s.txt, { tela: 'patrimonio', bem: b.id }); });
      pneusVeiculo(b, movimentosDoBem(b.id)).forEach(p => { if (['vencido', 'proximo'].includes(p.st)) add(`pneu-${b.id}-${p.m.id}-${p.st}`, p.st === 'vencido' ? 'perigo' : 'aviso', 'bi-pneu', `Pneu ${p.pos.toLowerCase()} – ${b.nome}`, `Rodou ${p.rodado.toLocaleString('pt-BR')} km de ${p.vida.toLocaleString('pt-BR')} km de vida útil (${Math.round(p.pct)}%).`, { tela: 'patrimonio', bem: b.id }); });
    }
    if (b.tipo === 'imovel') {
      if (b.contrato_fim) { const d = diasEntre(HOJE, b.contrato_fim); if (d <= 60) add(`contr-${b.id}-${b.contrato_fim}`, d < 0 ? 'perigo' : 'aviso', 'bi-file-earmark-text', `Contrato de aluguel – ${b.nome}`, d < 0 ? `Venceu em ${rotData(b.contrato_fim)}.` : `Termina em ${rotData(b.contrato_fim)} (${d} dias).`, { tela: 'patrimonio', bem: b.id }); }
      if (b.reajuste_mes) { const mAt = new Date().getMonth() + 1, prox = mAt % 12 + 1; if (b.reajuste_mes === mAt || b.reajuste_mes === prox) add(`reaj-${b.id}-${HOJE.slice(0, 4)}`, 'info', 'bi-graph-up', `Reajuste do aluguel – ${b.nome}`, `O reajuste anual${b.indice_reajuste ? ' (' + b.indice_reajuste + ')' : ''} é em ${MESES_LONGOS[b.reajuste_mes - 1]}. Atualize o valor do aluguel em Salário e fixos.`, { tela: 'patrimonio', bem: b.id }); }
      if (b.uso === 'Em construção' && b.orcamento > 0) { const tot = movimentosDoBem(b.id).filter(m => m.tipo === 'D').reduce((s, m) => s + m.total, 0); if (tot > b.orcamento) add(`obra-${b.id}-${ym(HOJE)}`, 'aviso', 'bi-bricks', `Obra acima do orçamento – ${b.nome}`, `Gasto ${dinheiro(tot)} de ${dinheiro(b.orcamento)} orçados.`, { tela: 'patrimonio', bem: b.id }); }
    }
  });
  // gastos do mês acima da média dos 3 meses anteriores
  const M = ym(HOJE), dia = new Date().getDate();
  if (dia >= 10) {
    const atual = {}, media = {};
    itensDeGasto([M]).filter(x => !x.para_quem).forEach(x => { atual[x.cat] = (atual[x.cat] || 0) + x.valor - x.reemb; });
    itensDeGasto([addM(M, -1), addM(M, -2), addM(M, -3)]).filter(x => !x.para_quem).forEach(x => { media[x.cat] = (media[x.cat] || 0) + (x.valor - x.reemb) / 3; });
    Object.entries(atual).forEach(([c, v]) => { const m = media[c] || 0; if (m > 50 && v > m * 1.3 && !['Renegociação', 'Juros e encargos'].includes(c)) add(`cat-${c}-${M}`, 'aviso', 'bi-graph-up-arrow', `Gastos com ${c} acima do normal`, `${dinheiro(v)} neste mês contra média de ${dinheiro(m)} (+${Math.round((v / m - 1) * 100)}%).`, { tela: 'gastos' }); });
  }
  // resultado previsto negativo
  const receitas = DB.valor("SELECT COALESCE(SUM(valor),0) FROM parcelas WHERE origem='conta' AND tipo='R' AND substr(data,1,7)=?", [M]);
  const despesas = despesasContaNoMes(M) + todosCartoes().reduce((s, c) => s + infoFatura(c, faturaQueVenceEm(c, M)).caixa, 0);
  if (receitas - despesas < 0 && (receitas > 0 || despesas > 0)) add(`res-${M}`, 'aviso', 'bi-exclamation-triangle', 'Mês fechando no vermelho', `Previsto: ${dinheiro(receitas - despesas)} em ${rotMesLongo(M)}.`, { tela: 'painel' });
  // IPVA: todo ano, em dezembro e janeiro, lembrar de conferir as datas e atualizar o valor
  const mesHoje = new Date().getMonth() + 1;
  if (mesHoje === 12 || mesHoje === 1) {
    const anoIpvaN = mesHoje === 12 ? Number(HOJE.slice(0, 4)) + 1 : Number(HOJE.slice(0, 4));
    DB.todos("SELECT a.*, b.nome bem_nome FROM assinaturas a LEFT JOIN bens b ON b.id=a.bem_id WHERE a.ativo=1 AND a.regra='ipva_sp'").forEach(a => {
      const di = diaIpvaSP(anoIpvaN, Number(a.regra_param));
      add(`ipva-valor-${a.id}-${anoIpvaN}`, 'aviso', 'bi-bank2', `IPVA ${anoIpvaN} – ${a.bem_nome || a.descricao}`, `Atualize o valor do IPVA de ${anoIpvaN} (muda todo ano). Vencimento: ${pad(di.dia)}/01/${anoIpvaN}${di.estimado ? ' (data estimada)' : ''}.`, { tela: 'ipva' });
      if (di.estimado) add(`ipva-cal-${anoIpvaN}`, 'info', 'bi-clipboard', `Calendário do IPVA ${anoIpvaN}`, 'As datas estão estimadas. Quando a Sefaz-SP divulgar, importe o calendário na aba Veículos.', { tela: 'veiculos' });
    });
  }
  // backup
  const ult = cfg('ultimo_backup', null), temDados = DB.valor('SELECT COUNT(*) FROM lancamentos') > 0;
  if (temDados && (!ult || diasEntre(ult, HOJE) > 7)) add(`backup-${ult || 'nunca'}`, 'info', 'bi-cloud-arrow-down', 'Faça uma cópia de segurança', ult ? `O último foi em ${rotData(ult)}.` : 'Você ainda não baixou nenhuma cópia de segurança. Os dados ficam só neste aparelho.', { tela: 'ajustes' });
  const lidas = new Set(DB.todos('SELECT chave FROM notificacoes_lidas').map(x => x.chave));
  const ordem = { perigo: 0, aviso: 1, info: 2 };
  return N.filter(n => !lidas.has(n.chave)).sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
}
let NOTIFS = [];
function atualizarSino() {
  try { NOTIFS = gerarNotificacoes(); } catch (e) { console.error(e); NOTIFS = []; }
  document.querySelectorAll('.badge-sino').forEach(b => { b.textContent = NOTIFS.length > 9 ? '9+' : String(NOTIFS.length); b.classList.toggle('d-none', !NOTIFS.length); b.classList.toggle('bg-danger', NOTIFS.some(n => n.nivel === 'perigo')); b.classList.toggle('bg-warning', !NOTIFS.some(n => n.nivel === 'perigo')); });
  notificarSistema();
}
const COR_NIVEL = { perigo: 'text-danger', aviso: 'text-warning-emphasis', info: 'text-primary' };
const cardNotif = (n, i) => `<div class="notif notif-${n.nivel}"><i class="bi ${n.icone} ${COR_NIVEL[n.nivel]}"></i><div class="flex-grow-1 min-w-0"><div class="fw-semibold">${esc(n.titulo)}</div><div class="mini">${esc(n.texto)}</div>
  <div class="d-flex gap-2 mt-1">${n.acao ? `<button type="button" class="btn btn-sm btn-link p-0" data-acao="abrirNotif" data-id="${i}">Ver</button>` : ''}<button type="button" class="btn btn-sm btn-link p-0 text-secondary" data-acao="dispensarNotif" data-id="${i}">Dispensar</button></div></div></div>`;
function abrirNotificacoes() {
  atualizarSino();
  const corpo = NOTIFS.length ? NOTIFS.map(cardNotif).join('') : '<div class="vazio"><i class="bi bi-bell-slash"></i>Nenhum aviso no momento.</div>';
  abrirJanela(`Notificações${NOTIFS.length ? ' (' + NOTIFS.length + ')' : ''}`, corpo, `${NOTIFS.length ? '<button type="button" class="btn btn-outline-secondary me-auto" data-acao="dispensarTodas">Dispensar todas</button>' : ''}<button type="button" class="btn btn-dark" data-acao="ir" data-id="ajustes" data-bs-dismiss="modal"><i class="bi bi-gear me-1"></i>Configurar</button>`, null, null);
}
/* notificações do sistema (celular/PC), quando o navegador permite */
function notificarSistema() {
  if (!('Notification' in window) || Notification.permission !== 'granted' || cfg('notif_sistema', '1') !== '1') return;
  let mostradas = {};
  try { mostradas = JSON.parse(localStorage.getItem('mf.notifMostradas') || '{}'); } catch (e) { /* ignora */ }
  NOTIFS.filter(n => n.nivel !== 'info' && !mostradas[n.chave]).slice(0, 3).forEach(n => {
    try { new Notification(n.titulo, { body: n.texto, icon: document.querySelector('link[rel=icon]')?.href, tag: n.chave }); mostradas[n.chave] = HOJE; } catch (e) { /* sem suporte */ }
  });
  try { localStorage.setItem('mf.notifMostradas', JSON.stringify(mostradas)); } catch (e) { /* ignora */ }
}
function resumoNotifPainel() {
  const top = NOTIFS.slice(0, 3);
  if (!top.length) return '';
  return `<section class="painel mb-3"><div class="d-flex justify-content-between align-items-center mb-2"><h2 class="mb-0"><i class="bi bi-bell me-1"></i>Avisos</h2>${NOTIFS.length > 3 ? `<button class="btn btn-sm btn-link" data-acao="notificacoes">Ver todos (${NOTIFS.length})</button>` : ''}</div>${top.map(cardNotif).join('')}</section>`;
}

/* ============================================================
   EDIÇÕES EXTRAS: categorias, pagamentos de fatura, arquivados
   ============================================================ */
function abrirCategorias(filtro = 'D') {
  const cats = DB.todos('SELECT c.*, (SELECT COUNT(*) FROM lancamentos l WHERE l.categoria_id=c.id)+(SELECT COUNT(*) FROM assinaturas a WHERE a.categoria_id=c.id) uso FROM categorias c WHERE COALESCE(c.ativo,1)=1 ORDER BY c.nome');
  const qt = t => cats.filter(c => t === 'T' || c.tipo === t || (c.tipo === 'A' && t !== 'T')).length;
  const corpo = `<div class="input-group mb-2"><span class="input-group-text"><i class="bi bi-search"></i></span><input class="form-control" name="busca" placeholder="Buscar categoria" autocomplete="off"></div>
    <div class="seg seg-cats mb-3" role="group">${[['D', 'Despesas'], ['R', 'Receitas'], ['T', 'Todas']].map(([v, r]) => `<input type="radio" class="btn-check" name="filtro" id="cf_${v}" value="${v}" ${v === filtro ? 'checked' : ''}><label class="btn" for="cf_${v}">${r} <small class="opacity-75">${qt(v)}</small></label>`).join('')}</div>
    <div class="lista-cats">${cats.map(c => `<button type="button" class="linha cat-linha" data-acao="editarCategoriaL" data-id="${c.id}" data-tipo="${c.tipo}" data-nome="${esc(normTxt(c.nome))}">
      <div class="ic ic-cat-${c.tipo}"><i class="bi ${iconeCategoria(c.nome)}"></i></div>
      <div class="meio"><div class="t">${esc(c.nome)}</div><div class="mini">${c.tipo === 'R' ? 'Receita' : c.tipo === 'A' ? 'Receita e despesa' : 'Despesa'}${c.uso ? ` · ${c.uso} lançamento${c.uso > 1 ? 's' : ''}` : ''}</div></div>
      <i class="bi bi-chevron-right opacity-50"></i></button>`).join('')}
      <p class="mini text-center my-3 d-none" id="catVazio">Nenhuma categoria encontrada.</p></div>`;
  const rodape = `<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Fechar</button><button type="button" class="btn btn-warning fw-semibold" data-acao="novaCategoriaL"><i class="bi bi-plus-lg me-1"></i>Nova categoria</button>`;
  abrirJanela('Categorias', corpo, rodape, f => {
    const at = () => {
      const t = f.filtro.value, q = normTxt(f.busca.value.trim()); let n = 0;
      f.querySelectorAll('.cat-linha').forEach(el => { const ok = (t === 'T' || el.dataset.tipo === t || el.dataset.tipo === 'A') && (!q || el.dataset.nome.includes(q)); el.classList.toggle('d-none', !ok); n += ok; });
      $('#catVazio').classList.toggle('d-none', n > 0);
    };
    f.busca.addEventListener('input', at); f.querySelectorAll('[name=filtro]').forEach(r => r.addEventListener('change', at)); at();
  });
}
function abrirCategoria(id, deLista = false, tipoNovo = 'D') {
  const c = id ? DB.um('SELECT * FROM categorias WHERE id=?', [id]) : { nome: '', tipo: tipoNovo };
  const voltar = () => { render(); abrirCategorias(c.tipo === 'R' ? 'R' : 'D'); };
  const uso = id ? DB.valor('SELECT (SELECT COUNT(*) FROM parcelas WHERE categoria_id=?)+(SELECT COUNT(*) FROM lancamentos WHERE categoria_id=?)+(SELECT COUNT(*) FROM assinaturas WHERE categoria_id=?)', [id, id, id]) : 0;
  const sistema = ['Renegociação', 'Juros e encargos', 'Taxas e IOF', 'Outros', 'Reembolso', 'Salário', 'Impostos e taxas', 'Veículos'].includes(c.nome);
  const corpo = `<div class="row g-3"><div class="col-sm-7"><label class="form-label">Nome</label><div class="input-group"><span class="input-group-text ic-prev" id="icPrev"><i class="bi ${c.icone || iconeAuto(c.nome)}"></i></span><input class="form-control" name="nome" maxlength="30" value="${esc(c.nome)}" ${sistema ? 'disabled' : ''}></div></div>
    <div class="col-sm-5"><label class="form-label">Usada em</label><select class="form-select" name="tipo"><option value="D" ${c.tipo === 'D' ? 'selected' : ''}>Despesas</option><option value="R" ${c.tipo === 'R' ? 'selected' : ''}>Receitas</option><option value="A" ${c.tipo === 'A' ? 'selected' : ''}>Ambos</option></select></div>
    ${id && uso ? `<div class="col-12"><label class="form-label">Ao excluir, mover os ${uso} lançamento(s) para</label><select class="form-select" name="destino">${categorias().filter(x => x.id !== id).map(x => `<option value="${x.id}" ${x.nome === 'Outros' ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>` : ''}
    <div class="col-12"><label class="form-label">Ícone</label><input type="hidden" name="icone" value="${esc(c.icone || '')}">
      <div class="grade-icones"><button type="button" class="ic-op ic-auto ${c.icone ? '' : 'ativo'}" data-ic="" title="Automático"><i class="bi ${iconeAuto(c.nome)}"></i><span>Auto</span></button>${ICONES_ESCOLHA.map(ic => `<button type="button" class="ic-op ${c.icone === ic ? 'ativo' : ''}" data-ic="${ic}"><i class="bi ${ic}"></i></button>`).join('')}</div></div>
    ${sistema ? '<div class="col-12 mini">Categoria usada pelo sistema: o nome não pode ser alterado nem excluído.</div>' : ''}</div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${id && !sistema ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i> Excluir</button>' + btnArquivar('categorias', id) : ''}${deLista ? `<button type="button" class="btn btn-outline-secondary" id="btnVoltarCat"><i class="bi bi-arrow-left me-1"></i>Voltar</button><button type="submit" class="btn btn-warning fw-semibold">Salvar</button>` : botoesPadrao('Salvar')}`;
  abrirJanela(id ? 'Editar categoria' : 'Nova categoria', corpo, rodape, f => {
    const bv = $('#btnVoltarCat'); if (bv) bv.onclick = voltar;
    const prev = () => { const auto = iconeAuto(f.nome.value || c.nome); f.querySelector('.ic-auto i').className = 'bi ' + auto; $('#icPrev').innerHTML = `<i class="bi ${f.icone.value || auto}"></i>`; };
    f.querySelectorAll('.ic-op').forEach(bt => bt.onclick = () => { f.icone.value = bt.dataset.ic; f.querySelectorAll('.ic-op').forEach(x => x.classList.toggle('ativo', x === bt)); prev(); });
    f.nome.addEventListener('input', prev);
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      if (!confirm(uso ? 'Excluir a categoria e mover os lançamentos dela?' : 'Excluir esta categoria?')) return;
      await DB.transacao(() => { if (uso) { const d = Number(f.destino.value); ['parcelas', 'lancamentos', 'assinaturas'].forEach(t => DB.exec(`UPDATE ${t} SET categoria_id=? WHERE categoria_id=?`, [d, id])); } DB.exec('DELETE FROM categorias WHERE id=?', [id]); });
      aviso('Categoria excluída.'); if (deLista) voltar(); else { fecharJanela(); render(); }
    };
  }, async f => {
    const nome = sistema ? c.nome : f.nome.value.trim();
    if (!nome) { $('#erro').textContent = 'Informe o nome.'; return false; }
    if (DB.valor('SELECT COUNT(*) FROM categorias WHERE lower(nome)=lower(?) AND id<>?', [nome, id || 0])) { $('#erro').textContent = 'Já existe uma categoria com esse nome.'; return false; }
    const icone = f.icone.value || null;
    await DB.transacao(() => id ? DB.exec('UPDATE categorias SET nome=?, tipo=?, icone=? WHERE id=?', [nome, f.tipo.value, icone, id]) : DB.exec('INSERT INTO categorias(nome, tipo, icone) VALUES (?,?,?)', [nome, f.tipo.value, icone]));
    ICONES_USER = null;
    aviso('Categoria salva.');
    if (deLista) { voltar(); return false; }
  });
}
function abrirPagamento(id) {
  const p = DB.um('SELECT * FROM pagamentos_fatura WHERE id=?', [id]); if (!p) return;
  const corpo = `<div class="row g-3"><div class="col-6"><label class="form-label">Valor pago</label>${campoM('dinheiro', 'valor', p.valor)}</div>
    <div class="col-6"><label class="form-label">Data</label><input class="form-control" name="data" type="date" value="${p.data}"></div>
    <div class="col-12"><label class="form-label">Pago com a conta</label><select class="form-select" name="conta_id">${opcoesContas(p.conta_id)}</select></div></div><div class="text-danger small mt-2" id="erro"></div>`;
  abrirJanela('Editar pagamento da fatura', corpo, `<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i> Excluir</button>${botoesPadrao('Salvar')}`, () => {
    $('#btnExcluir').onclick = async () => { if (!confirm('Excluir este pagamento?')) return; await DB.transacao(() => DB.exec('DELETE FROM pagamentos_fatura WHERE id=?', [id])); fecharJanela(); aviso('Pagamento excluído.'); render(); };
  }, async f => {
    const v = r2(num(f.valor.value)); if (!(v > 0)) { $('#erro').textContent = 'Informe o valor.'; return false; }
    await DB.transacao(() => DB.exec('UPDATE pagamentos_fatura SET valor=?, data=?, conta_id=? WHERE id=?', [v, f.data.value || p.data, Number(f.conta_id.value) || null, id]));
    aviso('Pagamento atualizado.');
  });
}
function abrirPessoa(id) {
  const p = id ? DB.um('SELECT * FROM pessoas WHERE id=?', [id]) : { nome: '', relacao: '', reembolsa: 1 };
  const corpo = `<div class="row g-3"><div class="col-sm-6"><label class="form-label">Nome</label><input class="form-control" name="nome" maxlength="40" value="${esc(p.nome)}" placeholder="Ex.: Pai"></div>
    ${campoOutro('relacao', 'Relação', [[null, ['Pai', 'Mãe', 'Cônjuge', 'Filho(a)', 'Irmão(ã)', 'Avô/Avó', 'Amigo(a)', 'Empresa']]], p.relacao, { col: 'col-sm-6', vazio: '—', rotCampo: 'Qual relação?', ph: 'Ex.: Tio' })}
    <div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="chkReembP" name="reembolsa" ${p.reembolsa ? 'checked' : ''}><label class="form-check-label" for="chkReembP">Costuma me reembolsar (marca o reembolso sozinho quando eu escolher esta pessoa)</label></div></div></div>
    <div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${id ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i> Excluir</button>' : ''}${id ? btnArquivar('pessoas', id) : ''}${botoesPadrao('Salvar')}`;
  abrirJanela(id ? 'Editar pessoa' : 'Nova pessoa', corpo, rodape, () => {
    const bx = $('#btnExcluir'); if (bx) bx.onclick = async () => { if (!confirm('Remover esta pessoa da lista? Os lançamentos dela continuam com o nome.')) return; await DB.transacao(() => DB.exec('DELETE FROM pessoas WHERE id=?', [id])); fecharJanela(); render(); };
  }, async f => {
    const nome = f.nome.value.trim();
    if (!nome || ehEu(nome)) { $('#erro').textContent = 'Informe um nome (diferente de “Eu”).'; return false; }
    if (DB.valor('SELECT COUNT(*) FROM pessoas WHERE lower(nome)=lower(?) AND id<>?', [nome, id || 0])) { $('#erro').textContent = 'Essa pessoa já está cadastrada.'; return false; }
    await DB.transacao(() => {
      if (id) {
        if (p.nome !== nome) ['UPDATE lancamentos SET para_quem=? WHERE para_quem=?', 'UPDATE assinaturas SET para_quem=? WHERE para_quem=?', 'UPDATE assinaturas SET reemb_pessoa=? WHERE reemb_pessoa=?', 'UPDATE reembolsos SET pessoa=? WHERE pessoa=?'].forEach(q => DB.exec(q, [nome, p.nome]));
        DB.exec('UPDATE pessoas SET nome=?, relacao=?, reembolsa=? WHERE id=?', [nome, f.relacao.value.trim() || null, f.reembolsa.checked ? 1 : 0, id]);
      } else DB.exec('INSERT INTO pessoas(nome, relacao, reembolsa) VALUES (?,?,?)', [nome, f.relacao.value.trim() || null, f.reembolsa.checked ? 1 : 0]);
    });
    aviso('Pessoa salva.');
  });
}
const ROT_BK = { manual: ['bi-shield-check', 'Feito por você'], 'automático': ['bi-clock', 'Automático do dia'], baixado: ['bi-download', 'Baixado'], 'antes de restaurar': ['bi-arrow-counterclockwise', 'Antes de restaurar'], 'antes de apagar tudo': ['bi-trash', 'Antes de apagar tudo'] };
const fmtTam = b => b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
async function carregarBackups() {
  const el = document.getElementById('listaBackups'); if (!el) return;
  let l = []; try { l = await DB.backupsListar(); } catch (e) { el.innerHTML = '<p class="mini mb-0">Este navegador não permite guardar cópias de segurança.</p>'; return; }
  el.innerHTML = l.length ? l.map(x => { const d = new Date(x.data), [ic, rot] = ROT_BK[x.motivo] || ['bi-archive', x.motivo];
    return `<div class="linha"><div class="ic"><i class="bi ${ic}"></i></div><div class="meio"><div class="t">${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
      <div class="mini">${esc(rot)} · ${x.lancamentos} lançamento(s) · ${fmtTam(x.tam)}</div></div>
      <div class="d-flex gap-1 flex-none"><button class="btn btn-sm btn-outline-success btn-ic" data-acao="backupRestaurar" data-id="${x.id}" title="Restaurar"><i class="bi bi-arrow-counterclockwise"></i>Restaurar</button>
      <button class="btn btn-sm btn-outline-secondary btn-ic" data-acao="backupBaixar" data-id="${x.id}" title="Baixar"><i class="bi bi-download"></i>Baixar</button>
      <button class="btn btn-sm btn-outline-danger btn-ic" data-acao="backupExcluir" data-id="${x.id}" title="Excluir"><i class="bi bi-trash"></i>Excluir</button></div></div>`; }).join('')
    : '<p class="mini mb-0 vazio-p">Nenhuma cópia ainda. Toque em “Fazer agora”.</p>';
}
function blocoLogos() {
  const bancos = [...new Set([...meusBancos(), ...DB.todos('SELECT banco FROM contas WHERE banco IS NOT NULL UNION SELECT banco FROM cartoes WHERE banco IS NOT NULL').map(x => x.banco)])];
  const bands = [...new Set([...todasBandeiras(), ...DB.todos('SELECT DISTINCT bandeira FROM cartoes WHERE bandeira IS NOT NULL').map(x => x.bandeira)])].filter(b => b !== 'Outra');
  const extra = { banco: bancosExtra(), band: bandeirasExtra() };
  const linha = (tipo, nome) => `<div class="linha clicavel" data-acao="editarBancoBand" data-id="${tipo}|${esc(nome)}">${tipo === 'banco' ? seloBanco(nome) : `<span class="logo-caixa">${logoBandeira(nome, 20)}</span>`}
    <div class="meio"><div class="t">${esc(nome)}</div>${extra[tipo].includes(nome) ? '<div class="mini">cadastrado por você</div>' : ''}</div><i class="bi bi-chevron-right text-secondary"></i></div>`;
  return `<section class="painel h-100"><h2><i class="bi bi-bank me-1"></i>Bancos e bandeiras</h2>
    <div class="d-flex align-items-center mb-1"><div class="mini fw-semibold">Bancos</div><button type="button" class="btn btn-sm btn-outline-secondary ms-auto" data-acao="novoBancoBand" data-id="banco"><i class="bi bi-plus-lg"></i>Banco</button></div>
    ${bancos.map(b => linha('banco', b)).join('')}
    <div class="d-flex align-items-center mt-3 mb-1"><div class="mini fw-semibold">Bandeiras</div><button type="button" class="btn btn-sm btn-outline-secondary ms-auto" data-acao="novoBancoBand" data-id="band"><i class="bi bi-plus-lg"></i>Bandeira</button></div>
    ${bands.map(b => linha('band', b)).join('')}
  </section>`;
}
function abrirBancoBand(tipo, nome) {
  const rot = tipo === 'banco' ? 'banco' : 'bandeira', chaveLista = tipo === 'banco' ? 'bancos_extra' : 'bandeiras_extra';
  const ehExtra = !nome || listaCfg(chaveLista).includes(nome);
  const emUso = nome ? DB.valor(tipo === 'banco' ? 'SELECT (SELECT COUNT(*) FROM contas WHERE banco=?)+(SELECT COUNT(*) FROM cartoes WHERE banco=?)' : 'SELECT COUNT(*) FROM cartoes WHERE bandeira=?', tipo === 'banco' ? [nome, nome] : [nome]) : 0;
  let novoLogo = undefined;
  const corpo = `<div class="row g-3">
    <div class="col-12"><label class="form-label">Nome ${tipo === 'banco' ? 'do banco' : 'da bandeira'}</label><input class="form-control" name="nome" maxlength="30" value="${esc(nome || '')}" ${ehExtra && !emUso ? '' : 'readonly'} placeholder="${tipo === 'banco' ? 'Ex.: Banco Pan' : 'Ex.: Diners'}"></div>
    <div class="col-12"><label class="form-label">Logo</label>
      <div class="d-flex align-items-center gap-2 flex-wrap"><span class="logo-prev me-1" id="logoPrev"></span>
        <label class="btn btn-outline-secondary mb-0 text-nowrap"><i class="bi bi-image"></i>Escolher imagem<input type="file" accept="image/*" hidden name="arquivo"></label>
        <button type="button" class="btn btn-outline-secondary text-nowrap d-none" id="btnSemLogo"><i class="bi bi-x-lg"></i>Sem logo</button></div></div>
  </div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${nome && ehExtra ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i>Excluir</button>' : ''}${botoesPadrao('Salvar')}`;
  abrirJanela(nome ? `Editar ${rot} – ${nome}` : (tipo === 'banco' ? 'Novo banco' : 'Nova bandeira'), corpo, rodape, f => {
    const prev = () => {
      const n = f.nome.value.trim() || '?', lg = novoLogo !== undefined ? novoLogo : (nome ? logoDe(tipo, nome) : null);
      $('#logoPrev').innerHTML = lg ? `<img src="${lg}" alt="">` : (tipo === 'banco' ? seloBanco(n, 48) : `<span class="cc-band">${esc(n)}</span>`);
      $('#btnSemLogo').classList.toggle('d-none', !lg);
    };
    f.nome.addEventListener('input', prev);
    f.arquivo.addEventListener('change', async () => { if (!f.arquivo.files[0]) return; try { novoLogo = await lerImagemLogo(f.arquivo.files[0]); prev(); } catch (e) { $('#erro').textContent = e.message; } });
    $('#btnSemLogo').onclick = () => { novoLogo = null; prev(); };
    prev();
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      if (!confirm(emUso ? `“${nome}” está em uso. Ele sai da lista, mas as contas/cartões continuam com o nome. Excluir?` : `Excluir “${nome}”?`)) return;
      await DB.transacao(() => { setCfg(chaveLista, JSON.stringify(listaCfg(chaveLista).filter(x => x !== nome))); DB.exec('DELETE FROM config WHERE chave=?', [chaveLogo(tipo, nome)]); });
      fecharJanela(); aviso('Excluído.'); render();
    };
  }, async f => {
    const n = f.nome.value.trim();
    if (!n) { $('#erro').textContent = 'Informe o nome.'; return false; }
    const todos = tipo === 'banco' ? [...todosBancos(), ...EMPRESAS_BENEFICIO] : todasBandeiras();
    if (n !== nome && todos.some(x => normTxt(x) === normTxt(n))) { $('#erro').textContent = 'Esse nome já está na lista.'; return false; }
    await DB.transacao(() => {
      if (!nome || (ehExtra && n !== nome)) {
        const l = listaCfg(chaveLista).filter(x => x !== nome); l.push(n); setCfg(chaveLista, JSON.stringify(l));
        if (nome && n !== nome) { const lg = DB.valor('SELECT valor FROM config WHERE chave=?', [chaveLogo(tipo, nome)]); DB.exec('DELETE FROM config WHERE chave=?', [chaveLogo(tipo, nome)]); if (lg && novoLogo === undefined) DB.exec('INSERT OR REPLACE INTO config(chave, valor) VALUES (?,?)', [chaveLogo(tipo, n), lg]); }
      }
      if (novoLogo) DB.exec('INSERT OR REPLACE INTO config(chave, valor) VALUES (?,?)', [chaveLogo(tipo, n), novoLogo]);
      else if (novoLogo === null) DB.exec('DELETE FROM config WHERE chave=?', [chaveLogo(tipo, n)]);
    });
    aviso(nome ? 'Salvo.' : tipo === 'banco' ? 'Banco cadastrado.' : 'Bandeira cadastrada.');
  });
}
/* ============================================================
   ARQUIVADOS: some das listas e telas, o histórico fica. Reativar traz tudo de volta.
   ============================================================ */
const ARQ = {
  contas: { rot: 'conta', fem: 1, ic: 'bi-bank', fixo: 'conta_id' },
  cartoes: { rot: 'cartão', ic: 'bi-credit-card-2-front', fixo: 'cartao_id' },
  bens: { rot: 'bem', ic: 'bi-house-door', fixo: 'bem_id' },
  empresas: { rot: 'empresa', fem: 1, ic: 'bi-buildings', fixo: 'empresa_id' },
  pessoas: { rot: 'pessoa', fem: 1, ic: 'bi-person' },
  categorias: { rot: 'categoria', fem: 1, ic: 'bi-tags' }
};
const CAT_SISTEMA = ['Renegociação', 'Juros e encargos', 'Taxas e IOF', 'Outros', 'Reembolso', 'Salário', 'Impostos e taxas', 'Veículos'];
const btnArquivar = (t, id) => `<button type="button" class="btn btn-outline-secondary btn-ic" data-acao="arquivar" data-id="${t}:${id}" title="Arquivar"><i class="bi bi-archive"></i>Arquivar</button>`;
async function arquivar(t, id) {
  const c = ARQ[t]; if (!c) return;
  const x = DB.um(`SELECT * FROM ${t} WHERE id=?`, [id]); if (!x) return;
  if (t === 'categorias' && CAT_SISTEMA.includes(x.nome)) return aviso('Esta categoria é usada pelo sistema e não pode ser arquivada.');
  const notas = [];
  if (t === 'contas') { const sd = saldoConta(id); if (Math.abs(sd) > 0.004) notas.push(`O saldo de ${dinheiro(sd)} continua contando nos totais até ser zerado.`); }
  if (t === 'cartoes') { const st = situacaoCartao(x); if (st.emAberto + st.futuro > 0.004) notas.push(`Ainda há ${dinheiro(r2(st.emAberto + st.futuro))} a pagar: as faturas continuam aparecendo até serem pagas.`); }
  const fixos = c.fixo ? DB.todos(`SELECT descricao FROM assinaturas WHERE ${c.fixo}=? AND ativo=1`, [id]) : [];
  if (fixos.length) notas.push(`${fixos.length} fixo(s) ligados serão pausados: ${fixos.slice(0, 4).map(f => f.descricao).join(', ')}${fixos.length > 4 ? '…' : ''}.`);
  if (!confirm(`Arquivar ${c.fem ? 'a' : 'o'} ${c.rot} “${x.nome}”?\n\nSome das listas, mas o histórico fica guardado. Dá para reativar em Arquivados.${notas.length ? '\n\n' + notas.join('\n') : ''}`)) return;
  await DB.transacao(() => {
    DB.exec(`UPDATE ${t} SET ativo=0 WHERE id=?`, [id]);
    if (c.fixo) { DB.todos(`SELECT id FROM assinaturas WHERE ${c.fixo}=? AND ativo=1`, [id]).forEach(a => removerPendentesFixo(a.id)); DB.exec(`UPDATE assinaturas SET ativo=0, arquivo_ref=? WHERE ${c.fixo}=? AND ativo=1`, [`${t}:${id}`, id]); }
  });
  if (t === 'cartoes' && V.cartao === id) { V.cartao = null; V.fatura = null; }
  if (t === 'bens' && V.bem === id) V.bem = null;
  fecharJanela(); aviso(`${c.rot[0].toUpperCase() + c.rot.slice(1)} arquivad${c.fem ? 'a' : 'o'}. Está em Arquivados.`); render();
}
async function reativar(t, id) {
  if (t === 'formas') { await DB.transacao(() => DB.exec('UPDATE formas_pagamento SET ativo=1 WHERE codigo=?', [id])); aviso('Forma de pagamento reativada.'); return render(); }
  if (t === 'fixos') { await DB.transacao(() => { DB.exec('UPDATE assinaturas SET ativo=1, arquivo_ref=NULL WHERE id=?', [Number(id)]); gerarAssinaturas(); }); aviso('Fixo reativado.'); return render(); }
  if (!ARQ[t]) return;
  let n = 0;
  await DB.transacao(() => {
    DB.exec(`UPDATE ${t} SET ativo=1 WHERE id=?`, [Number(id)]);
    n = DB.valor('SELECT COUNT(*) FROM assinaturas WHERE arquivo_ref=?', [`${t}:${id}`]);
    DB.exec('UPDATE assinaturas SET ativo=1, arquivo_ref=NULL WHERE arquivo_ref=?', [`${t}:${id}`]);
    if (n) gerarAssinaturas();
  });
  aviso('Reativado.' + (n ? ` ${n} fixo(s) voltaram a ser lançados.` : '')); render();
}
/* ============================================================
   SAÚDE: planos (saúde / odontológico) e atendimentos
   ============================================================ */
const TIPOS_SAUDE = { 'Consulta': ['bi-clipboard2-pulse', 'Consultas', 'Ex.: Clínico geral, cardiologista'], 'Exame': ['bi-droplet-half', 'Exames', 'Ex.: Hemograma, raio-X, ultrassom'],
  'Hospital': ['bi-hospital', 'Hospital', 'Ex.: Pronto-socorro, internação'], 'Cirurgia': ['bi-bandaid', 'Cirurgias', 'Ex.: Retirada de vesícula'], 'Procedimento': ['bi-heart-pulse', 'Procedimentos', 'Ex.: Fisioterapia, vacina, curativo'],
  'Dentista': ['bi-emoji-smile', 'Dentista', 'Ex.: Limpeza, restauração, canal'], 'Medicamento': ['bi-capsule', 'Farmácia', 'Ex.: Antibiótico'], 'Outro': ['bi-plus-square', 'Saúde', 'Descreva'] };
const OPERADORAS = { saude: ['Unimed', 'Uniplan', 'Bradesco Saúde', 'SulAmérica', 'Amil', 'Hapvida', 'NotreDame Intermédica', 'Porto Saúde', 'Prevent Senior', 'Cassi', 'GEAP', 'São Francisco Saúde'],
  odonto: ['OdontoPrev', 'Amil Dental', 'Bradesco Dental', 'SulAmérica Odonto', 'MetLife', 'Uniodonto', 'Porto Odonto', 'Hapvida Odonto'] };
const COR_SAUDE = { Consulta: '#1c7ed6', Exame: '#ae3ec9', Hospital: '#e03131', Cirurgia: '#c2255c', Procedimento: '#0ca678', Dentista: '#1098ad', Medicamento: '#f08c00', Outro: '#495057' };
const ROT_COB = { particular: 'Particular', plano: 'Pelo plano', copart: 'Coparticipação' };
const planosSaude = (soAtivos = true) => DB.todos(`SELECT * FROM planos_saude ${soAtivos ? 'WHERE ativo=1' : ''} ORDER BY tipo DESC, operadora`);
const custoMeuPlano = p => (p.pagador || 'eu') === 'eu' ? (p.valor || 0) : p.pagador === 'empresa' ? (p.minha_parte || 0) : 0;
const nomePlano = p => [p.operadora, p.nome_plano].filter(Boolean).join(' ') || (p.tipo === 'odonto' ? 'Plano odontológico' : 'Plano de saúde');
const opcoesPessoa = sel => `<option value="">${esc(rotuloEu())}</option>` + pessoasCad().map(p => `<option ${p.nome === sel ? 'selected' : ''}>${esc(p.nome)}</option>`).join('');
// plano descontado no salário: vira um desconto no holerite da empresa
function sincPlanoFolha(p, remover) {
  DB.todos("SELECT * FROM assinaturas WHERE empresa_id IS NOT NULL AND tipo='R' AND (forma IS NULL OR forma<>'beneficio')").forEach(a => {
    const tag = `[plano#${p.id}]`, itens = holeriteDe(a).filter(i => !String(i.nome || '').includes(tag));
    if (!remover && custoMeuPlano(p) > 0 && p.pagamento === 'folha' && p.ativo && a.empresa_id === p.empresa_id) itens.push({ t: 'D', nome: `${p.tipo === 'odonto' ? 'Plano odontológico' : 'Plano de saúde'} ${tag}`, valor: custoMeuPlano(p) });
    if (JSON.stringify(itens) === JSON.stringify(holeriteDe(a))) return;
    const h = a.bruto > 0 ? resumoHolerite(a.bruto, itens) : null;
    DB.exec('UPDATE assinaturas SET holerite=?, valor=? WHERE id=?', [JSON.stringify(itens), h ? h.liquido : a.valor, a.id]);
  });
}
function abrirPlano(id, tipoNovo, padrao = {}) {
  const p = id ? DB.um('SELECT * FROM planos_saude WHERE id=?', [id]) : Object.assign({ tipo: tipoNovo || 'saude', operadora: '', nome_plano: '', carteirinha: '', acomodacao: 'Enfermaria', coparticipacao: 0, valor: '', dia: 10, pagamento: 'conta', conta_id: contaPadrao(), cartao_id: cartaoPadrao(), empresa_id: empresas()[0]?.id, para_quem: '', observacao: '', ativo: 1 }, padrao);
  const corpo = `<div class="row g-3">
    <div class="col-12"><div class="seg w-100" role="group"><button type="button" class="seg-btn flex-fill ${p.tipo === 'saude' ? 'ativo' : ''}" data-tipoplano="saude"><i class="bi bi-shield-plus me-1"></i>Plano de saúde</button><button type="button" class="seg-btn flex-fill ${p.tipo === 'odonto' ? 'ativo' : ''}" data-tipoplano="odonto"><i class="bi bi-emoji-smile me-1"></i>Odontológico</button></div><input type="hidden" name="tipo" value="${p.tipo}"></div>
    <div class="col-12 f-oper"></div>
    <div class="col-sm-6"><label class="form-label">Nome do plano</label><input class="form-control" name="nome_plano" maxlength="40" value="${esc(p.nome_plano || '')}" placeholder="Ex.: Nacional Flex"></div>
    <div class="col-sm-6"><label class="form-label">Nº da carteirinha</label><input class="form-control" name="carteirinha" maxlength="30" inputmode="numeric" value="${esc(p.carteirinha || '')}"></div>
    <div class="col-12 col-sm-6 f-saude"><label class="form-label">Acomodação</label><select class="form-select" name="acomodacao">${['Enfermaria', 'Apartamento', 'Ambulatorial'].map(x => `<option ${x === p.acomodacao ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="col-12 col-sm-6"><label class="form-label">Para quem</label><select class="form-select" name="para_quem">${opcoesPessoa(p.para_quem)}</select></div>
    <div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="chkCopart" name="coparticipacao" ${p.coparticipacao ? 'checked' : ''}><label class="form-check-label" for="chkCopart">Tem coparticipação (paga uma parte de consultas e exames)</label></div></div>
    <div class="col-12"><div class="painel"><div class="fw-semibold mb-2"><i class="bi bi-cash-stack me-1"></i>Mensalidade</div><div class="row g-2">
      <div class="col-12"><label class="form-label d-block">Quem paga</label><div class="btn-group seg-check w-100" role="group">
        ${[['eu', 'bi-person', 'Eu'], ['empresa', 'bi-buildings', 'Empresa'], ['outro', 'bi-people', 'Terceiros']].map(([v, ic, n]) => `<input type="radio" class="btn-check" name="pagador" id="pgd_${v}" value="${v}" ${(p.pagador || 'eu') === v ? 'checked' : ''}><label class="btn btn-outline-dark" for="pgd_${v}"><i class="bi ${ic} me-1"></i>${n}</label>`).join('')}</div></div>
      <div class="col-12 f-pgd-empresa"><label class="form-label">Empresa que paga</label><select class="form-select" name="empresa_paga">${empresas().map(e => `<option value="${e.id}" ${e.id == p.empresa_id ? 'selected' : ''}>${esc(e.nome)}</option>`).join('') || '<option value="">Cadastre a empresa em Salário e fixos</option>'}</select></div>
      <div class="f-pgd-outro col-12"><div class="row g-2">${campoOutro('pagador_nome', 'Pessoa', [[null, pessoasCad().map(x => x.nome)]], p.pagador_nome || (pessoasCad()[0]?.nome || ''), { rotOutro: 'Outra pessoa (digitar)', rotCampo: 'Nome', ph: 'Ex.: Pai' })}</div></div>
      <div class="col-6"><label class="form-label lbl-valor-plano">Valor por mês</label>${campoM('dinheiro', 'valor', p.valor)}</div>
      <div class="col-12 f-divisao"><label class="form-label d-block">Quanto eu pago</label><div class="seg w-100 mb-2" role="group">${[['nada', 'Nada'], ['metade', 'Metade'], ['outro', 'Outro valor'], ['tudo', 'Tudo']].map(([v, n]) => `<button type="button" class="seg-btn flex-fill" data-parte="${v}">${n}</button>`).join('')}</div>
        <div class="row g-2"><div class="col-6"><label class="form-label">Minha parte por mês</label>${campoM('dinheiro', 'minha_parte', p.minha_parte ?? 0)}</div><div class="col-6 d-flex align-items-end"><div class="mini" id="parteEmp"></div></div></div></div>
      <div class="col-6 f-dia"><label class="form-label">Vence todo dia</label>${campoM('int', 'dia', p.dia || 10, 'data-min="1" data-max="31" maxlength="2"')}</div>
      <div class="col-12 f-pgd-eu"><label class="form-label d-block lbl-como-paga">Como paga</label><div class="btn-group seg-check w-100" role="group">
        ${[['conta', 'bi-bank', 'Boleto'], ['cartao', 'bi-credit-card', 'Cartão'], ['folha', 'bi-briefcase', 'Salário']].map(([v, ic, n]) => `<input type="radio" class="btn-check" name="pagamento" id="pg_${v}" value="${v}" ${p.pagamento === v ? 'checked' : ''}><label class="btn btn-outline-dark" for="pg_${v}"><i class="bi ${ic} me-1"></i>${n}</label>`).join('')}</div></div>
      <div class="col-12 f-pg-conta"><label class="form-label">Conta</label><select class="form-select" name="conta_id">${opcoesContas(p.conta_id, x => x.tipo !== 'Benefício')}</select></div>
      <div class="col-12 f-pg-cartao"><label class="form-label">Cartão</label><select class="form-select" name="cartao_id">${opcoesCartoes(p.cartao_id)}</select></div>
      <div class="col-12 f-pg-folha"><label class="form-label">Descontado no salário da empresa</label><select class="form-select" name="empresa_id">${empresas().map(e => `<option value="${e.id}" ${e.id == p.empresa_id ? 'selected' : ''}>${esc(e.nome)}</option>`).join('') || '<option value="">Cadastre a empresa em Salário e fixos</option>'}</select><div class="mini mt-1">Entra como desconto no holerite e o líquido é recalculado.</div></div>
    </div></div></div>
    <div class="col-12"><label class="form-label">Observações</label><textarea class="form-control" name="observacao" rows="2" maxlength="300" placeholder="Carências, telefone da central, rede credenciada…">${esc(p.observacao || '')}</textarea></div>
  </div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${id ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i>Excluir</button>' : ''}${botoesPadrao('Salvar')}`;
  abrirJanela(id ? 'Editar plano – ' + nomePlano(p) : 'Novo plano de saúde', corpo, rodape, f => {
    let tipoAt = null;
    const at = () => {
      const tp = f.tipo.value;
      if (tp !== tipoAt) { const atual = f.operadora ? f.operadora.value : p.operadora; f.querySelectorAll('[data-outro-de="operadora"]').forEach(x => x.remove()); f.querySelector('.f-oper').outerHTML = campoOutro('operadora', 'Operadora', [[null, OPERADORAS[tp]]], tp === tipoAt ? atual : (tipoAt === null ? p.operadora : ''), { col: 'col-12 f-oper', rotOutro: 'Outra (digitar)', rotCampo: 'Nome da operadora' }).replace('<!--outro-->', ''); tipoAt = tp; }
      f.querySelectorAll('.f-saude').forEach(e => e.classList.toggle('d-none', tp !== 'saude'));
      const quem = f.elements.pagador.value, minha = num(f.minha_parte.value), total = num(f.valor.value);
      const eu = quem === 'eu' || (quem === 'empresa' && minha > 0), pg = f.elements.pagamento.value;
      f.querySelector('.f-divisao').classList.toggle('d-none', quem !== 'empresa');
      const ptxt = minha <= 0 ? 'nada' : total > 0 && Math.abs(minha - total / 2) < 0.01 ? 'metade' : total > 0 && Math.abs(minha - total) < 0.01 ? 'tudo' : 'outro';
      f.querySelectorAll('[data-parte]').forEach(x => x.classList.toggle('ativo', x.dataset.parte === ptxt));
      $('#parteEmp').innerHTML = quem === 'empresa' && total > 0 ? `Empresa paga <b>${dinheiro(Math.max(0, r2(total - minha)))}</b>` : '';
      f.querySelector('.lbl-como-paga').textContent = quem === 'empresa' ? 'Como pago a minha parte' : 'Como paga';
      if (quem === 'empresa' && f.empresa_paga.value) f.empresa_id.value = f.empresa_paga.value;
      f.querySelector('.f-pgd-empresa').classList.toggle('d-none', quem !== 'empresa'); f.querySelector('.f-pgd-outro').classList.toggle('d-none', quem !== 'outro'); f.querySelector('.f-pgd-eu').classList.toggle('d-none', !eu);
      f.querySelector('.lbl-valor-plano').textContent = quem === 'empresa' ? 'Valor total do plano' : quem === 'eu' ? 'Valor por mês' : 'Valor por mês (opcional)';
      f.querySelector('.f-pg-conta').classList.toggle('d-none', !eu || pg !== 'conta'); f.querySelector('.f-pg-cartao').classList.toggle('d-none', !eu || pg !== 'cartao'); f.querySelector('.f-pg-folha').classList.toggle('d-none', !eu || pg !== 'folha' || quem === 'empresa'); f.querySelector('.f-dia').classList.toggle('d-none', !eu || pg === 'folha');
    };
    f.addEventListener('click', e => {
      const pb = e.target.closest('[data-parte]'); if (pb) { const t = num(f.valor.value), v = pb.dataset.parte; if (v === 'nada') setM(f.minha_parte, 0); else if (v === 'metade') setM(f.minha_parte, r2(t / 2)); else if (v === 'tudo') setM(f.minha_parte, t); else f.minha_parte.focus(); at(); return; }
      const b = e.target.closest('[data-tipoplano]'); if (b) { f.tipo.value = b.dataset.tipoplano; f.querySelectorAll('[data-tipoplano]').forEach(x => x.classList.toggle('ativo', x === b)); at(); } });
    aoMudar(at); at();
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      if (!confirm('Excluir este plano? A mensalidade deixa de ser lançada (o que já foi lançado continua).')) return;
      await DB.transacao(() => { if (p.assinatura_id) DB.exec('UPDATE assinaturas SET ativo=0 WHERE id=?', [p.assinatura_id]); sincPlanoFolha(p, true); DB.exec('UPDATE saude_eventos SET plano_id=NULL WHERE plano_id=?', [id]); DB.exec('DELETE FROM planos_saude WHERE id=?', [id]); });
      fecharJanela(); aviso('Plano excluído.'); render();
    };
  }, async f => {
    const d = { tipo: f.tipo.value, operadora: f.operadora.value.trim() || null, nome_plano: f.nome_plano.value.trim() || null, carteirinha: f.carteirinha.value.trim() || null, acomodacao: f.tipo.value === 'saude' ? f.acomodacao.value : null,
      coparticipacao: f.coparticipacao.checked ? 1 : 0, valor: r2(num(f.valor.value)), dia: Math.min(31, Math.max(1, int(f.dia.value) || 10)), pagamento: f.elements.pagamento.value,
      conta_id: Number(f.conta_id.value) || null, cartao_id: Number(f.cartao_id.value) || null, empresa_id: Number(f.empresa_id.value) || null, para_quem: f.para_quem.value || null, observacao: f.observacao.value.trim() || null, ativo: 1,
      pagador: f.elements.pagador.value, pagador_nome: f.elements.pagador.value === 'outro' ? f.pagador_nome.value.trim() || null : null,
      minha_parte: f.elements.pagador.value === 'empresa' ? r2(num(f.minha_parte.value)) : null };
    if (d.pagador === 'empresa' && d.minha_parte > 0 && d.valor > 0 && d.minha_parte > d.valor) { $('#erro').textContent = 'A sua parte não pode ser maior que o valor total.'; return false; }
    if (d.pagador === 'empresa') { d.empresa_id = Number(f.empresa_paga.value) || null; if (!(d.minha_parte > 0)) d.pagamento = 'conta'; if (!d.empresa_id) { $('#erro').textContent = 'Cadastre a empresa em Salário e fixos.'; return false; } }
    if (d.pagador === 'outro' && !d.pagador_nome) { $('#erro').textContent = 'Informe quem paga o plano.'; return false; }
    if (!d.operadora) { $('#erro').textContent = 'Informe a operadora.'; return false; }
    const meu = custoMeuPlano(d);
    if (meu > 0 && d.pagamento === 'cartao' && !d.cartao_id) { $('#erro').textContent = 'Escolha o cartão.'; return false; }
    if (meu > 0 && d.pagamento === 'folha' && !d.empresa_id) { $('#erro').textContent = 'Cadastre a empresa em Salário e fixos para descontar no salário.'; return false; }
    await DB.transacao(() => {
      let pid = id;
      const cols = Object.keys(d);
      if (id) DB.exec(`UPDATE planos_saude SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`, [...cols.map(c => d[c]), id]);
      else pid = DB.exec(`INSERT INTO planos_saude(${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map(c => d[c]));
      if (d.pagador === 'outro' && d.pagador_nome && !pessoaPorNome(d.pagador_nome) && !ehEu(d.pagador_nome)) DB.exec('INSERT INTO pessoas(nome) VALUES (?)', [d.pagador_nome]);
      const pl = DB.um('SELECT * FROM planos_saude WHERE id=?', [pid]);
      // mensalidade vira um fixo (exceto quando é descontada no salário)
      const ex = pl.assinatura_id ? DB.um('SELECT * FROM assinaturas WHERE id=?', [pl.assinatura_id]) : null;
      if (meu > 0 && d.pagamento !== 'folha') {
        const cartao_ = d.pagamento === 'cartao';
        const a = { tipo: 'D', descricao: nomePlano(pl) + (d.pagador === 'empresa' ? ' (minha parte)' : ''), valor: meu, forma: cartao_ ? 'credito' : 'debito', cartao_id: cartao_ ? d.cartao_id : null, conta_id: cartao_ ? null : d.conta_id, dia: d.dia,
          categoria_id: catId(d.tipo === 'odonto' ? 'Plano odontológico' : 'Plano de saúde') || catId('Saúde'), ativo: 1, periodo: 'mensal', para_quem: d.para_quem, tipo_gasto: 'Plano de saúde' };
        if (ex) { const c2 = Object.keys(a); DB.exec(`UPDATE assinaturas SET ${c2.map(c => c + '=?').join(',')} WHERE id=?`, [...c2.map(c => a[c]), ex.id]); }
        else { a.inicio = ym(HOJE); const c2 = Object.keys(a); const aid = DB.exec(`INSERT INTO assinaturas(${c2.join(',')}) VALUES (${c2.map(() => '?').join(',')})`, c2.map(c => a[c])); DB.exec('UPDATE planos_saude SET assinatura_id=? WHERE id=?', [aid, pid]); }
      } else if (ex) DB.exec('UPDATE assinaturas SET ativo=0 WHERE id=?', [ex.id]);
      sincPlanoFolha(pl);
      gerarAssinaturas();
    });
    aviso(id ? 'Plano salvo.' : d.pagador === 'empresa' && meu > 0 ? `Plano cadastrado: você paga ${dinheiro(meu)}${d.pagamento === 'folha' ? ' no salário' : ' por mês'} e a empresa o resto.` : d.pagador !== 'eu' ? 'Plano cadastrado (' + (d.pagador === 'empresa' ? 'pago pela ' + (empresa(d.empresa_id)?.nome || 'empresa') + ', aparece no cadastro dela' : 'pago por ' + d.pagador_nome) + '). Não gera gasto para você.' : d.pagamento === 'folha' ? 'Plano cadastrado. Desconto incluído no salário.' : 'Plano cadastrado. A mensalidade entra sozinha todo mês.');
  });
}
function abrirAtendimento(id, tipoNovo) {
  const e = id ? DB.um('SELECT * FROM saude_eventos WHERE id=?', [id]) : { tipo: tipoNovo || 'Consulta', descricao: '', prestador: '', profissional: '', data: HOJE, retorno: '', cobertura: planosSaude().length ? 'plano' : 'particular', plano_id: planosSaude()[0]?.id, valor: '', para_quem: '', observacao: '' };
  const l = e.lancamento_id ? DB.um('SELECT * FROM lancamentos WHERE id=?', [e.lancamento_id]) : null;
  const pg = l ? { forma: l.forma, conta_id: l.conta_id, cartao_id: l.cartao_id, parcelas: l.parcelas } : { forma: 'pix', conta_id: contaPadrao(), cartao_id: cartaoPadrao(), parcelas: 2 };
  const pls = planosSaude(), prestadores = DB.todos('SELECT DISTINCT prestador v FROM saude_eventos WHERE prestador IS NOT NULL UNION SELECT DISTINCT profissional FROM saude_eventos WHERE profissional IS NOT NULL').map(x => x.v);
  const corpo = `<div class="row g-3">
    <div class="col-12"><div class="grade-tipos">${Object.entries(TIPOS_SAUDE).map(([t, [ic]]) => `<button type="button" class="tipo-saude ${t === e.tipo ? 'ativo' : ''}" style="--ac:${COR_SAUDE[t]}" data-tsaude="${t}"><i class="bi ${ic}"></i><span>${t}</span></button>`).join('')}</div><input type="hidden" name="tipo" value="${esc(e.tipo)}"></div>
    <div class="col-12"><label class="form-label">Descrição</label><input class="form-control" name="descricao" maxlength="80" value="${esc(e.descricao)}" placeholder="${esc(TIPOS_SAUDE[e.tipo]?.[2] || '')}"></div>
    <div class="col-sm-6"><label class="form-label lbl-prest">Local / clínica</label><input class="form-control" name="prestador" list="listaPrest" maxlength="60" value="${esc(e.prestador || '')}"></div>
    <div class="col-sm-6"><label class="form-label lbl-prof">Médico</label><input class="form-control" name="profissional" list="listaPrest" maxlength="60" value="${esc(e.profissional || '')}"><datalist id="listaPrest">${prestadores.map(v => `<option value="${esc(v)}">`).join('')}</datalist></div>
    <div class="col-12"><label class="form-label">Data</label><div class="d-flex gap-1 align-items-center"><button type="button" class="chip-data" data-dia="0">Hoje</button><button type="button" class="chip-data" data-dia="-1">Ontem</button><input class="form-control" name="data" type="date" value="${e.data}"></div></div>
    <div class="col-12"><label class="form-label">Para quem</label><select class="form-select" name="para_quem">${opcoesPessoa(e.para_quem)}</select></div>
    <div class="col-12"><label class="form-label d-block">Cobertura</label><div class="btn-group seg-check w-100" role="group">
      ${Object.entries(ROT_COB).map(([v, n]) => `<input type="radio" class="btn-check" name="cobertura" id="cob_${v}" value="${v}" ${e.cobertura === v ? 'checked' : ''}><label class="btn btn-outline-dark" for="cob_${v}">${n}</label>`).join('')}</div></div>
    <div class="col-12 f-plano"><label class="form-label">Plano</label><select class="form-select" name="plano_id">${pls.map(p => `<option value="${p.id}" ${p.id == e.plano_id ? 'selected' : ''}>${esc(nomePlano(p))}</option>`).join('') || '<option value="">Nenhum plano cadastrado</option>'}</select></div>
    <div class="col-12 f-valor"><div class="painel"><div class="fw-semibold mb-2"><i class="bi bi-cash-stack me-1"></i><span class="tit-valor">Valor pago</span></div><div class="row g-2">
      <div class="col-6"><label class="form-label">Valor</label>${campoM('dinheiro', 'valor', e.valor)}</div>
      <div class="col-6"><label class="form-label">Forma</label><select class="form-select" name="forma">${[['pix', 'Pix'], ['debito', 'Débito'], ['dinheiro', 'Dinheiro'], ['credito', 'Crédito à vista'], ['credito_parcelado', 'Crédito parcelado']].filter(([v]) => formaAtiva(v) || v === pg.forma).map(([v, n]) => `<option value="${v}" ${v === pg.forma ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="col-12 f-pconta"><label class="form-label">Conta</label><select class="form-select" name="conta_id">${opcoesContas(pg.conta_id)}</select></div>
      <div class="col-8 f-pcartao"><label class="form-label">Cartão</label><select class="form-select" name="cartao_id">${opcoesCartoes(pg.cartao_id)}</select></div>
      <div class="col-4 f-pparc"><label class="form-label">Parcelas</label>${campoM('int', 'parcelas', pg.parcelas || 2, 'data-min="2" data-max="24" maxlength="2"')}</div></div></div></div>
    <div class="col-6"><label class="form-label">Retorno (opcional)</label><input class="form-control" name="retorno" type="date" value="${e.retorno || ''}"></div>
    <div class="col-12"><label class="form-label">Observações</label><textarea class="form-control" name="observacao" rows="3" maxlength="500" placeholder="Diagnóstico, orientações, resultado do exame, remédios receitados…">${esc(e.observacao || '')}</textarea></div>
  </div><div class="text-danger small mt-2" id="erro"></div>`;
  const rodape = `${id ? '<button type="button" class="btn btn-outline-danger me-auto" id="btnExcluir"><i class="bi bi-trash"></i>Excluir</button>' : ''}${botoesPadrao('Salvar')}`;
  abrirJanela(id ? 'Editar atendimento – ' + e.descricao : 'Novo atendimento de saúde', corpo, rodape, f => {
    const marcaData = () => f.querySelectorAll('.chip-data').forEach(bt => bt.classList.toggle('ativo', f.data.value === addDias(HOJE, Number(bt.dataset.dia))));
    f.querySelectorAll('.chip-data').forEach(bt => bt.onclick = () => { f.data.value = addDias(HOJE, Number(bt.dataset.dia)); f.data.dispatchEvent(new Event('change', { bubbles: true })); marcaData(); });
    f.data.addEventListener('change', marcaData); marcaData();
    const at = () => {
      const t = f.tipo.value, cob = f.elements.cobertura.value;
      f.descricao.placeholder = TIPOS_SAUDE[t]?.[2] || '';
      f.querySelector('.lbl-prest').textContent = t === 'Exame' ? 'Laboratório / clínica' : t === 'Hospital' || t === 'Cirurgia' ? 'Hospital' : t === 'Medicamento' ? 'Farmácia' : 'Local / clínica';
      f.querySelector('.lbl-prof').textContent = t === 'Dentista' ? 'Dentista' : t === 'Medicamento' ? 'Receitado por' : 'Médico / profissional';
      f.querySelector('.f-plano').classList.toggle('d-none', cob === 'particular');
      f.querySelector('.tit-valor').textContent = cob === 'copart' ? 'Coparticipação paga' : cob === 'plano' ? 'Valor pago (se houve)' : 'Valor pago';
      const fo = f.forma.value, cart = fo.startsWith('credito');
      f.querySelector('.f-pconta').classList.toggle('d-none', cart); f.querySelector('.f-pcartao').classList.toggle('d-none', !cart); f.querySelector('.f-pparc').classList.toggle('d-none', fo !== 'credito_parcelado');
      f.querySelector('.f-pcartao').classList.toggle('col-8', fo === 'credito_parcelado'); f.querySelector('.f-pcartao').classList.toggle('col-12', fo !== 'credito_parcelado');
    };
    // dentista usa o plano odontológico; o resto, o plano de saúde
    const planoDoTipo = t => { const alvo = t === 'Dentista' ? 'odonto' : 'saude', pl = pls.find(x => x.tipo === alvo); if (pl) f.plano_id.value = pl.id; };
    if (!id) planoDoTipo(e.tipo);
    f.addEventListener('click', ev => { const b = ev.target.closest('[data-tsaude]'); if (b) { f.tipo.value = b.dataset.tsaude; f.querySelectorAll('[data-tsaude]').forEach(x => x.classList.toggle('ativo', x === b)); planoDoTipo(b.dataset.tsaude); at(); } });
    aoMudar(at); at();
    const bx = $('#btnExcluir');
    if (bx) bx.onclick = async () => {
      if (!confirm('Excluir este atendimento?' + (e.lancamento_id ? ' O gasto lançado também será removido.' : ''))) return;
      await DB.transacao(() => { if (e.lancamento_id) excluirLancamentoBD(e.lancamento_id); DB.exec('DELETE FROM saude_eventos WHERE id=?', [id]); });
      fecharJanela(); aviso('Atendimento excluído.'); render();
    };
  }, async f => {
    const t = f.tipo.value, cob = f.elements.cobertura.value, valor = r2(num(f.valor.value)), fo = f.forma.value, cart = fo.startsWith('credito');
    const d = { tipo: t, descricao: f.descricao.value.trim(), prestador: f.prestador.value.trim() || null, profissional: f.profissional.value.trim() || null, data: f.data.value || HOJE, retorno: f.retorno.value || null,
      cobertura: cob, plano_id: cob === 'particular' ? null : Number(f.plano_id.value) || null, valor, para_quem: f.para_quem.value || null, observacao: f.observacao.value.trim() || null };
    if (!d.descricao) { $('#erro').textContent = 'Informe a descrição.'; f.descricao.focus(); return false; }
    if (cob === 'particular' && !(valor > 0)) { $('#erro').textContent = 'Informe o valor pago.'; return false; }
    if (valor > 0 && cart && !Number(f.cartao_id.value)) { $('#erro').textContent = 'Escolha o cartão.'; return false; }
    if (d.retorno && d.retorno < d.data) { $('#erro').textContent = 'O retorno deve ser depois da data do atendimento.'; return false; }
    await DB.transacao(() => {
      if (e.lancamento_id) { excluirLancamentoBD(e.lancamento_id); d.lancamento_id = null; }
      if (valor > 0) {
        const n = fo === 'credito_parcelado' ? Math.max(2, int(f.parcelas.value) || 2) : 1;
        d.lancamento_id = inserirLancamento({ tipo: 'D', descricao: `${t}: ${d.descricao}${d.prestador ? ' – ' + d.prestador : ''}`, valor, data: d.data, categoria_id: catId(TIPOS_SAUDE[t][1]) || catId('Saúde'),
          forma: fo, conta_id: cart ? null : Number(f.conta_id.value) || null, cartao_id: cart ? Number(f.cartao_id.value) : null, parcelas: n, juros_mes: 0, observacao: 'Lançado pela tela Saúde', para_quem: d.para_quem });
      } else d.lancamento_id = null;
      const cols = Object.keys(d);
      if (id) DB.exec(`UPDATE saude_eventos SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`, [...cols.map(c => d[c]), id]);
      else DB.exec(`INSERT INTO saude_eventos(${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map(c => d[c]));
    });
    aviso(valor > 0 ? 'Atendimento salvo e gasto lançado.' : 'Atendimento salvo.');
  });
}
function telaSaude() {
  const ano = HOJE.slice(0, 4), filtro = V.fSaude || 'Todos';
  const cats = ['Saúde', 'Plano de saúde', 'Plano odontológico', ...Object.values(TIPOS_SAUDE).map(x => x[1])];
  const gastoAno = r2(DB.valor(`SELECT COALESCE(SUM(p.valor),0) FROM parcelas p JOIN categorias c ON c.id=p.categoria_id WHERE p.tipo='D' AND p.pendente=0 AND substr(p.data,1,4)=? AND c.nome IN (${cats.map(() => '?').join(',')})`, [ano, ...cats]));
  const pls = planosSaude(), mensal = r2(pls.reduce((s_, p) => s_ + custoMeuPlano(p), 0));
  const evs = DB.todos('SELECT e.*, p.operadora, p.nome_plano FROM saude_eventos e LEFT JOIN planos_saude p ON p.id=e.plano_id ORDER BY e.data DESC, e.id DESC');
  const evAno = evs.filter(x => x.data.startsWith(ano));
  const lista = filtro === 'Todos' ? evs : evs.filter(x => x.tipo === filtro);
  const retornos = evs.filter(x => x.retorno && x.retorno >= HOJE).sort((a, b) => a.retorno.localeCompare(b.retorno));
  const pessoa = n => n ? esc(n) : esc(rotuloEu());
  return `<div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
    <div class="d-flex align-items-center gap-3"><div class="ic-grande"><i class="bi bi-heart-pulse"></i></div><h1 class="h4 fw-bold mb-0">Saúde</h1></div>
    <div class="d-flex gap-2"><button class="btn btn-outline-secondary btn-sm" data-acao="novoPlano"><i class="bi bi-shield-plus"></i>Plano</button><button class="btn btn-warning btn-sm" data-acao="novoAtendimento"><i class="bi bi-plus-lg"></i>Atendimento</button></div></div>
  <div class="row g-3 mb-3">
    <div class="col-6 col-md-4"><div class="kpi"><span>Gasto com saúde em ${ano}</span><b class="neg">${dinheiro(gastoAno)}</b></div></div>
    <div class="col-6 col-md-4"><div class="kpi"><span>Meus planos por mês</span><b>${dinheiro(mensal)}</b></div></div>
    <div class="col-12 col-md-4"><div class="kpi"><span>Atendimentos em ${ano}</span><b>${evAno.length}</b></div></div>
  </div>
  <section class="painel mb-3"><h2><i class="bi bi-shield-plus me-1"></i>Planos</h2>
    ${pls.length ? `<div class="row g-2">${pls.map(p => `<div class="col-md-6"><div class="emp-card clicavel" data-acao="editarPlano" data-id="${p.id}"><div class="d-flex align-items-center gap-2">
      <span class="emp-ic saude"><i class="bi ${p.tipo === 'odonto' ? 'bi-emoji-smile' : 'bi-shield-plus'}"></i></span>
      <div class="flex-grow-1 min-w-0"><div class="t text-truncate fw-semibold">${esc(nomePlano(p))}</div><div class="mini">${p.tipo === 'odonto' ? 'Odontológico' : 'Saúde' + (p.acomodacao ? ' · ' + esc(p.acomodacao) : '')}${p.coparticipacao ? ' · coparticipação' : ''} · ${pessoa(p.para_quem)}</div></div>
      <div class="text-end"><div class="fw-bold">${p.valor > 0 ? dinheiro(p.valor) : '—'}</div><div class="mini">${(p.pagador || 'eu') === 'empresa' ? esc(empresa(p.empresa_id)?.nome || 'Empresa') + ': ' + textoPagPlano(p) : p.pagador === 'outro' ? 'pago por ' + esc(p.pagador_nome || 'outra pessoa') : p.pagamento === 'folha' ? 'no salário' : 'dia ' + p.dia}</div></div></div></div></div>`).join('')}</div>`
      : `<div class="grade-escolha">${[['saude', 'bi-shield-plus', 'Plano de saúde', 'consultas, exames, internação', '#e64980'], ['odonto', 'bi-emoji-smile', 'Plano odontológico', 'dentista e tratamentos', '#1098ad']].map(([t, ic, rot, sub, cor]) => `<button type="button" class="escolha" style="--ac:${cor}" data-acao="novoPlano" data-id="${t}"><span class="ab-ic"><i class="bi ${ic}"></i></span><b>${rot}</b><small class="mini">${sub}</small></button>`).join('')}</div>
      <div class="mini mt-2"><i class="bi bi-info-circle me-1"></i>Sem plano? Registre os atendimentos particulares abaixo.</div>`}
  </section>
  ${retornos.length ? `<section class="painel mb-3"><h2><i class="bi bi-calendar-heart me-1"></i>Próximos retornos</h2>${retornos.slice(0, 5).map(x => `<div class="linha clicavel" data-acao="editarAtendimento" data-id="${x.id}"><div class="ic"><i class="bi ${TIPOS_SAUDE[x.tipo]?.[0] || 'bi-heart-pulse'}"></i></div><div class="meio"><div class="t">${esc(x.descricao)}</div><div class="mini">${esc([x.profissional, x.prestador].filter(Boolean).join(' · '))}</div></div><div class="fw-bold">${rotData(x.retorno)}</div></div>`).join('')}</section>` : ''}
  <section class="painel">${(() => {
    const cor = t => COR_SAUDE[t] || '#e64980', ic = t => TIPOS_SAUDE[t]?.[0] || 'bi-heart-pulse';
    const qt = t => evs.filter(x => x.tipo === t).length, totAno = r2(evAno.reduce((a, x) => a + (x.valor || 0), 0));
    const cab = `<div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3"><div><h2 class="mb-0"><i class="bi bi-clipboard2-pulse"></i>Atendimentos</h2>
      ${evs.length ? `<div class="mini mt-1">${evAno.length} em ${ano}${totAno > 0 ? ' · ' + dinheiro(totAno) + ' pagos por você' : ''}</div>` : ''}</div>
      ${evs.length ? '<button class="btn btn-success btn-sm" data-acao="novoAtendimento"><i class="bi bi-plus-lg"></i> Atendimento</button>' : ''}</div>`;
    if (!evs.length) return cab + `<div class="mini mb-2 fw-semibold">O que você quer registrar?</div><div class="grade-escolha grade-saude">${Object.keys(TIPOS_SAUDE).map(t => `<button type="button" class="escolha" style="--ac:${cor(t)}" data-acao="novoAtendimento" data-id="${t}"><span class="ab-ic"><i class="bi ${ic(t)}"></i></span><b>${t}</b><small class="mini">${esc({ Medicamento: 'Farmácia, remédios', Outro: 'Outros gastos com saúde' }[t] || TIPOS_SAUDE[t][2].replace('Ex.: ', ''))}</small></button>`).join('')}</div>`;
    const tipos = Object.keys(TIPOS_SAUDE).filter(t => qt(t) || t === filtro);
    const chips = `<div class="chips-saude mb-3">${['Todos', ...tipos].map(t => `<button type="button" class="chip-saude ${t === filtro ? 'ativo' : ''}" style="--ac:${t === 'Todos' ? '#3d9bd6' : cor(t)}" data-acao="fSaude" data-id="${t}">${t === 'Todos' ? '<i class="bi bi-grid"></i>' : `<i class="bi ${ic(t)}"></i>`}${t}<small>${t === 'Todos' ? evs.length : qt(t)}</small></button>`).join('')}</div>`;
    if (!lista.length) return cab + chips + '<p class="mini vazio-p">Nenhum registro deste tipo.</p>';
    let mesAnt = '';
    const itens = lista.slice(0, 80).map(x => { const m = x.data.slice(0, 7), sep = m !== mesAnt ? `<div class="sep-mes">${rotMesLongo(m)}</div>` : ''; mesAnt = m;
      const cob = x.cobertura === 'plano' ? ['st-paga', 'Plano'] : x.cobertura === 'copart' ? ['st-fechada', 'Coparticipação'] : ['st-vazia', 'Particular'];
      return sep + `<div class="at-card clicavel" style="--ac:${cor(x.tipo)}" data-acao="editarAtendimento" data-id="${x.id}">
        <div class="at-data"><b>${x.data.slice(8, 10)}</b><span>${MESES[Number(x.data.slice(5, 7)) - 1]}</span></div>
        <span class="at-ic"><i class="bi ${ic(x.tipo)}"></i></span>
        <div class="meio"><div class="t">${esc(x.descricao || x.tipo)}</div>
          <div class="at-tags"><span class="at-tipo">${esc(x.tipo)}</span><span class="status ${cob[0]}">${cob[1]}${x.operadora && x.cobertura !== 'particular' ? ' · ' + esc(x.operadora) : ''}</span>${x.para_quem && !ehEu(x.para_quem) ? `<span class="at-pessoa"><i class="bi bi-person"></i> ${pessoa(x.para_quem)}</span>` : ''}${x.retorno && x.retorno >= HOJE ? `<span class="at-ret"><i class="bi bi-calendar-heart"></i> retorno ${rotData(x.retorno).slice(0, 5)}</span>` : ''}</div>
          ${x.prestador || x.profissional ? `<div class="mini text-truncate"><i class="bi bi-geo-alt"></i> ${[x.prestador, x.profissional].filter(Boolean).map(esc).join(' · ')}</div>` : ''}
          ${x.observacao ? `<div class="mini fst-italic text-truncate"><i class="bi bi-chat-left-text"></i> ${esc(x.observacao)}</div>` : ''}</div>
        <div class="valor ${x.valor > 0 ? 'neg' : 'text-secondary'}">${x.valor > 0 ? dinheiro(x.valor) : x.cobertura === 'plano' ? 'coberto' : '—'}</div></div>`; }).join('');
    return cab + chips + itens;
  })()}
  </section>`;
}
function telaArquivados() {
  const q = (sql, p = []) => DB.todos(sql, p);
  const ac = q('SELECT * FROM contas WHERE ativo=0 ORDER BY nome'), cs = q('SELECT * FROM cartoes WHERE ativo=0 ORDER BY nome');
  const vs = q("SELECT * FROM bens WHERE ativo=0 AND tipo='veiculo' ORDER BY nome"), is = q("SELECT * FROM bens WHERE ativo=0 AND tipo<>'veiculo' ORDER BY nome");
  const es = q('SELECT * FROM empresas WHERE ativo=0 ORDER BY nome'), ps = q('SELECT * FROM pessoas WHERE ativo=0 ORDER BY nome'), cg = q('SELECT * FROM categorias WHERE ativo=0 ORDER BY nome');
  const fm = q('SELECT * FROM formas_pagamento WHERE ativo=0 ORDER BY nome');
  const fx = q('SELECT a.*, c.nome cat_nome FROM assinaturas a LEFT JOIN categorias c ON c.id=a.categoria_id WHERE a.ativo=0 AND a.arquivo_ref IS NULL AND a.empresa_id IS NULL ORDER BY a.descricao');
  const btns = (t, id, excluir = true) => `<div class="d-flex gap-1 flex-none"><button class="btn btn-sm btn-outline-success" data-acao="reativar" data-id="${t}:${id}"><i class="bi bi-arrow-counterclockwise"></i>Reativar</button>${excluir ? `<button class="btn btn-sm btn-outline-danger btn-ic" data-acao="excluirDefinitivo" data-id="${t}:${id}" title="Excluir de vez"><i class="bi bi-trash"></i>Excluir</button>` : ''}</div>`;
  const linha = (ic, t, sub, acoes) => `<div class="linha arq-linha">${ic}<div class="meio"><div class="t">${t}</div>${sub ? `<div class="mini">${sub}</div>` : ''}</div>${acoes}</div>`;
  const icx = (i, cor) => `<div class="ic" ${cor ? `style="background:${esc(cor)};color:#fff"` : ''}><i class="bi ${i}"></i></div>`;
  const secoes = [
    ['Contas', 'bi-bank', ac.map(a => { const sd = saldoConta(a.id); return linha(a.banco && a.tipo !== 'Carteira' ? seloBanco(a.banco) : icx(iconeConta(a.tipo)), esc(a.nome), `${esc(rotTipoConta(a.tipo))} · saldo ${dinheiro(sd)}${Math.abs(sd) > 0.004 ? ' · <span class="neg">ainda conta nos totais</span>' : ''}`, btns('contas', a.id)); })],
    ['Cartões', 'bi-credit-card-2-front', cs.map(c => { const st = situacaoCartao(c), pend = r2(st.emAberto + st.futuro); return linha(c.banco ? seloBanco(c.banco) : icx('bi-credit-card', c.cor), esc(c.nome) + (c.final4 ? ' •••• ' + esc(c.final4) : ''), `${esc(c.bandeira || '')}${pend > 0 ? ` · <span class="neg">${dinheiro(pend)} a pagar</span>` : ' · sem pendências'}`, btns('cartoes', c.id)); })],
    ['Veículos', 'bi-car-front', vs.map(b => linha(icx(iconeBem(b)), esc(b.nome), esc(b.subtipo || '') + ' ' + placaHtml(b.placa), btns('bens', b.id)))],
    ['Imóveis e outros bens', 'bi-house-door', is.map(b => linha(icx(iconeBem(b)), esc(b.nome), esc([ROT_TIPO_BEM[b.tipo], b.subtipo, b.uso].filter(Boolean).join(' · ')), btns('bens', b.id)))],
    ['Empresas', 'bi-buildings', es.map(e => linha(icx((VINCULOS[e.vinculo] || VINCULOS.CLT).ic), esc(e.nome), esc([e.vinculo, e.cargo].filter(Boolean).join(' · ')), btns('empresas', e.id)))],
    ['Pessoas', 'bi-people', ps.map(p_ => linha(icx('bi-person'), esc(p_.nome), esc(p_.relacao || ''), btns('pessoas', p_.id)))],
    ['Categorias', 'bi-tags', cg.map(c => linha(icCat(c.nome, 38), esc(c.nome), c.tipo === 'R' ? 'Receitas' : c.tipo === 'A' ? 'Receitas e despesas' : 'Despesas', btns('categorias', c.id)))],
    ['Formas de pagamento', 'bi-wallet2', fm.map(f => linha(icx('bi-wallet2'), esc(f.nome), 'Escondida nos lançamentos', btns('formas', f.codigo, false)))],
    ['Fixos pausados', 'bi-calendar2-x', fx.map(a => linha(icx(a.tipo === 'R' ? 'bi-cash-stack' : 'bi-calendar2-check'), esc(a.descricao), `${a.tipo === 'R' ? 'Receita' : 'Gasto'} · ${dinheiro(a.valor)}${a.cat_nome ? ' · ' + esc(a.cat_nome) : ''}`, `<div class="d-flex gap-1"><button class="btn btn-sm btn-outline-success" data-acao="reativar" data-id="fixos:${a.id}"><i class="bi bi-arrow-counterclockwise"></i>Reativar</button><button class="btn btn-sm btn-outline-secondary btn-ic" data-acao="editarAssinatura" data-id="${a.id}" title="Abrir"><i class="bi bi-pencil"></i>Abrir</button></div>`))]
  ];
  const total = secoes.reduce((n, x) => n + x[2].length, 0);
  return `<div class="d-flex align-items-center gap-3 mb-3"><div class="ic-grande"><i class="bi bi-archive"></i></div><div><h1 class="h4 fw-bold mb-0">Arquivados</h1><div class="mini">${total ? total + ' item(ns)' : 'Nada arquivado'}</div></div></div>
  ${total ? `<div class="row g-3">${secoes.filter(x => x[2].length).map(([t, ic, it]) => `<div class="col-lg-6"><section class="painel h-100"><h2><i class="bi ${ic} me-1"></i>${t} <span class="badge text-bg-secondary">${it.length}</span></h2>${it.join('')}</section></div>`).join('')}</div>`
    : `<div class="painel vazio"><i class="bi bi-archive"></i><p>Use o botão <b>Arquivar</b> ao editar uma conta, cartão, veículo, imóvel, empresa, pessoa ou categoria. Eles saem das listas, mas o histórico continua.</p></div>`}`;
}
async function excluirDefinitivo(ref) {
  const [t, idS] = ref.split(':'), id = Number(idS);
  if (!ARQ[t]) return;
  const nome = DB.valor(`SELECT nome FROM ${t} WHERE id=?`, [id]);
  if (['empresas', 'pessoas', 'categorias'].includes(t)) {
    if (!confirm(`Excluir “${nome}” de vez? ${t === 'categorias' ? 'Os lançamentos dela vão para “Outros”.' : 'Os lançamentos continuam com o nome.'} Essa ação não pode ser desfeita.`)) return;
    await DB.transacao(() => {
      if (t === 'empresas') { excluirEmpresaBD(id); return; }
      if (t === 'categorias') { const o = catId('Outros'); ['parcelas', 'lancamentos', 'assinaturas'].forEach(x => DB.exec(`UPDATE ${x} SET categoria_id=? WHERE categoria_id=?`, [o, id])); }
      DB.exec(`DELETE FROM ${t} WHERE id=?`, [id]);
    });
    aviso('Excluído.'); return render();
  }
  const coluna = { contas: 'conta_id', cartoes: 'cartao_id', bens: 'bem_id' }[t];
  const n = DB.valor(`SELECT COUNT(*) FROM lancamentos WHERE ${coluna}=?`, [id]);
  if (!confirm(`Excluir “${nome}” de vez?${n ? ` Os ${n} lançamento(s) ligados a ele também serão apagados.` : ''} Essa ação não pode ser desfeita.`)) return;
  await DB.transacao(() => {
    if (t === 'bens') { DB.exec('UPDATE lancamentos SET bem_id=NULL WHERE bem_id=?', [id]); DB.exec('UPDATE assinaturas SET bem_id=NULL WHERE bem_id=?', [id]); DB.exec('DELETE FROM lembretes_bem WHERE bem_id=?', [id]); DB.exec('DELETE FROM km_registros WHERE bem_id=?', [id]); }
    else if (t === 'contas') { excluirContaBD(id); return; }
    else {
      DB.todos(`SELECT id FROM lancamentos WHERE ${coluna}=?`, [id]).forEach(x => { DB.exec('DELETE FROM recebimentos WHERE lancamento_id=?', [x.id]); excluirLancamentoBD(x.id); });
      DB.todos('SELECT id FROM assinaturas WHERE cartao_id=?', [id]).forEach(a => removerPendentesFixo(a.id)); DB.exec('UPDATE assinaturas SET ativo=0, cartao_id=NULL WHERE cartao_id=?', [id]);
      DB.exec(`DELETE FROM parcelas WHERE ${coluna}=?`, [id]);
      if (t === 'cartoes') { DB.exec('DELETE FROM pagamentos_fatura WHERE cartao_id=?', [id]); DB.todos('SELECT id FROM renegociacoes WHERE cartao_id=?', [id]).forEach(r => { DB.exec('DELETE FROM parcelas WHERE renegociacao_id=?', [r.id]); DB.exec('DELETE FROM renegociacoes WHERE id=?', [r.id]); }); DB.exec('UPDATE assinaturas SET ativo=0 WHERE cartao_id=?', [id]); }
      if (t === 'contas') { DB.exec('UPDATE pagamentos_fatura SET conta_id=NULL WHERE conta_id=?', [id]); DB.todos('SELECT id FROM assinaturas WHERE conta_id=?', [id]).forEach(a => removerPendentesFixo(a.id)); DB.exec('UPDATE assinaturas SET ativo=0 WHERE conta_id=?', [id]); DB.exec('UPDATE recebimentos SET conta_id=NULL WHERE conta_id=?', [id]); }
    }
    DB.exec(`DELETE FROM ${t} WHERE id=?`, [id]);
  });
  aviso('Excluído.'); render();
}

/* ============================================================
   IMPORTAÇÃO DE FATURA / EXTRATO (CSV e OFX)
   ============================================================ */
const normTxt = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
async function lerTextoArquivo(file) {
  const buf = await file.arrayBuffer();
  let t = new TextDecoder('utf-8').decode(buf);
  if (t.includes('�')) t = new TextDecoder('windows-1252').decode(buf);
  return t.replace(/^﻿/, '');
}
function parseValorBR(s) {
  if (s == null) return NaN;
  let t = String(s).replace(/R\$/gi, '').replace(/\s/g, '').replace('−', '-');
  if (!t) return NaN;
  const neg = t.startsWith('-') || t.endsWith('-') || /^\(.*\)$/.test(t) || /(?:\d)(d|db|deb)$/i.test(t);
  t = t.replace(/[^\d.,]/g, '');
  if (!t) return NaN;
  const lc = t.lastIndexOf(','), ld = t.lastIndexOf('.');
  if (lc > -1 && ld > -1) t = lc > ld ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (lc > -1) t = t.replace(/\./g, '').replace(',', '.');
  else if (ld > -1 && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const v = parseFloat(t);
  return isFinite(v) ? (neg ? -v : v) : NaN;
}
const MESES_ABR = { jan: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
function parseDataBR(s, anoRef) {
  s = String(s || '').trim(); let m, y, mo, d;
  if ((m = normTxt(s).match(/^(\d{1,2})[\s/.-]*(jan|fev|feb|mar|abr|apr|mai|may|jun|jul|ago|aug|set|sep|out|oct|nov|dez|dec)[a-z]*\.?[\s/.-]*(\d{2,4})?/))) { d = +m[1]; mo = MESES_ABR[m[2]]; y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : (anoRef || +HOJE.slice(0, 4)); return mo && d >= 1 && d <= 31 ? y + '-' + pad(mo) + '-' + pad(d) : null; }
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})$/))) { d = +m[1]; mo = +m[2]; y = anoRef || +HOJE.slice(0, 4); if (!anoRef && (y + '-' + pad(mo) + '-' + pad(d)) > addDias(HOJE, 60)) y--; return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? y + '-' + pad(mo) + '-' + pad(d) : null; }
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/))) [d, mo, y] = [+m[1], +m[2], +m[3] < 100 ? 2000 + +m[3] : +m[3]];
  else if ((m = s.match(/^(\d{4})(\d{2})(\d{2})/))) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else return null;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return y + '-' + pad(mo) + '-' + pad(d);
}
function lerParcela(txtParc, desc) {
  let m = String(txtParc || '').match(/(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})/i);
  if (!m) m = String(desc || '').match(/parc(?:ela)?\.?\s*(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})/i) || String(desc || '').match(/\(?\b(\d{1,2})\/(\d{1,2})\)?\s*$/);
  if (!m) return null;
  const x = +m[1], y = +m[2];
  return x >= 1 && y >= 2 && x <= y && y <= 48 ? { x, y } : null;
}
const baseDesc = s => normTxt(String(s || '').replace(/[-–]?\s*parc(?:ela)?\.?\s*\d{1,2}\s*(?:\/|de)\s*\d{1,2}/ig, '').replace(/\(?\b\d{1,2}\/\d{1,2}\)?\s*$/, '').replace(/^iof\/taxas – /i, '')).replace(/[^a-z0-9]/g, '').slice(0, 14);
const descCheia = s => normTxt(String(s || '').replace(/[-–]?\s*parc(?:ela)?\.?\s*\d{1,2}\s*(?:\/|de)\s*\d{1,2}/ig, '')).replace(/^(pix (enviado|recebido|emitido)|transferencia (enviada|recebida)( pelo pix)?|compra no debito|compra debito|pagamento|pagto|pag) */, '').replace(/[^a-z0-9]/g, '');

function parseCSV(txt) {
  const linhas = txt.split(/\r?\n/).filter(l => l.trim());
  const amostra = linhas.slice(0, 15).join('\n');
  const conta = d => amostra.split(d).length - 1;
  const delim = [';', ',', '\t'].sort((a, b) => conta(b) - conta(a))[0];
  const dividir = l => {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (q) { if (ch === '"') { if (l[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true; else if (ch === delim) { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur); return out.map(x => x.trim());
  };
  return linhas.map(dividir);
}
const SINONIMOS = {
  data: ['data de compra', 'data da compra', 'data', 'date', 'release_date', 'transaction_date', 'data lancamento', 'data do lancamento', 'data de lancamento', 'data lanc.', 'data lanc', 'dt. lancamento', 'dt lancamento', 'data movimento', 'data mov.', 'data mov', 'data da transacao', 'data transacao', 'data operacao', 'dt'],
  desc: ['descricao', 'title', 'titulo', 'historico', 'transaction_type', 'description', 'estabelecimento', 'description', 'descricao do lancamento', 'lancamento', 'memo', 'detalhe', 'detalhes', 'complemento', 'transacao', 'movimentacao'],
  valor: ['valor (em r$)', 'valor em r$', 'valor (r$)', 'valor r$', 'valor', 'amount', 'transaction_net_amount', 'net_amount', 'quantia', 'valor lancamento', 'valor da transacao'],
  credito: ['credito (r$)', 'credito', 'creditos', 'entrada', 'entradas', 'valor credito'],
  debito: ['debito (r$)', 'debito', 'debitos', 'saida', 'saidas', 'valor debito'],
  natureza: ['tipo lancamento', 'tipo de lancamento', 'tipo transacao', 'tipo de transacao', 'deb/cred', 'deb./cred.', 'd/c', 'c/d', 'natureza', 'entrada/saida', 'sinal'],
  parcela: ['parcela', 'parcelas', 'installment', 'nº parcela', 'n parcela'],
  categoria: ['categoria', 'category', 'ramo', 'segmento'],
  id: ['identificador', 'id', 'reference_id', 'fitid', 'codigo', 'n° documento', 'nº documento', 'documento', 'docto.', 'docto', 'nr. doc.']
};
// nome da coluna do arquivo em português (bancos que exportam em inglês, ex.: Nubank "date, title, amount")
const COL_PT = { release_date: 'Data', transaction_date: 'Data', transaction_type: 'Descrição', transaction_net_amount: 'Valor', net_amount: 'Valor', reference_id: 'Identificador', partial_balance: 'Saldo', date: 'Data', title: 'Descrição', amount: 'Valor', description: 'Descrição', category: 'Categoria', installment: 'Parcela', installments: 'Parcelas', id: 'Identificador', type: 'Tipo', balance: 'Saldo', value: 'Valor', memo: 'Descrição' };
const nomeColuna = (h, i) => { const k = normTxt(h || ''); return COL_PT[k] ? COL_PT[k] + ' (' + h + ')' : (h || 'Coluna ' + (i + 1)); };
// arquivo sem cabeçalho (ex.: alguns extratos Itaú): descobre data, valor e descrição pelo conteúdo
function adivinharColunas(rows) {
  const am = rows.filter(r => r.length > 1).slice(0, 40), n = Math.max(0, ...am.map(r => r.length)), map = {};
  const taxa = (i, f) => am.filter(r => f(r[i])).length / (am.length || 1);
  const cols = Array.from({ length: n }, (_, i) => i);
  const dat = cols.map(i => [i, taxa(i, x => !!parseDataBR(x))]).sort((a, b) => b[1] - a[1])[0]; if (dat && dat[1] > .6) map.data = dat[0];
  const val = cols.filter(i => i !== map.data).map(i => [i, taxa(i, x => /^[\s(+-]*(R\$)?\s*-?[\d.]+,\d{2}\s*[-)CD]?$|^-?\d+\.\d{2}$/i.test(String(x || '').trim()))]).sort((a, b) => b[1] - a[1])[0]; if (val && val[1] > .6) map.valor = val[0];
  const des = cols.filter(i => i !== map.data && i !== map.valor).map(i => [i, am.reduce((a, r) => a + String(r[i] || '').replace(/[\d.,\s-]/g, '').length, 0)]).sort((a, b) => b[1] - a[1])[0]; if (des && des[1] > 0) map.desc = des[0];
  return map;
}
function detectarColunas(cab) {
  const n = cab.map(normTxt), usado = new Set(), map = {};
  for (const passe of ['exato', 'parcial']) {
    for (const [campo, syns] of Object.entries(SINONIMOS)) {
      if (map[campo] != null) continue;
      for (const s of syns) {
        const i = n.findIndex((h, j) => !usado.has(j) && (passe === 'exato' ? h === s : h.startsWith(s) && !/us\$|usd|dolar/.test(h)));
        if (i > -1) { map[campo] = i; usado.add(i); break; }
      }
    }
  }
  return map;
}
function parseOFX(txt) {
  const out = [];
  txt.split(/<STMTTRN>/i).slice(1).forEach(b => {
    const g = t => { const m = b.match(new RegExp('<' + t + '>([^<\\r\\n]*)', 'i')); return m ? m[1].trim() : ''; };
    const v = parseFloat(g('TRNAMT').replace(',', '.'));
    const memo = g('MEMO'), nome = g('NAME');
    out.push({ data: parseDataBR(g('DTPOSTED')), desc: memo && nome && !memo.includes(nome) ? nome + ' ' + memo : memo || nome, valor: v, id: g('FITID'), parcelaTxt: '', catArq: '' });
  });
  return { cartao: /<CCSTMTRS>/i.test(txt), linhas: out };
}

const PALAVRAS_CAT = [
  [/parcelamento de fatura|parcelamento da fatura|fatura parcelada/, 'Renegociação'],
  [/\biof\b|tarifa|anuidade|encargo|juros|multa/, 'Taxas e IOF'],
  [/posto|combust|gasolina|etanol|diesel|shell|ipiranga|petrobras|\bbr mania/, 'Combustível'],
  [/vivo|claro|tim |\boi |internet|net servicos|celular|recarga cel/, 'Celular e internet'],
  [/smart ?fit|academia|bluefit|wellhub|gympass|totalpass|esporte|centauro|decathlon/, 'Academia e esportes'],
  [/petz|cobasi|pet ?shop|veterin|racao/, 'Pets'],
  [/barbear|cabeleir|salao|manicure|estetic|boticario|natura|sephora/, 'Beleza e cuidados'],
  [/renner|riachuelo|c ?& ?a\b|cea |zara|hering|marisa|calcad|roupa/, 'Vestuário'],
  [/viagem|hotel|pousada|airbnb|booking|decolar|latam|gol |azul |passagem/, 'Viagens'],
  [/seguro|porto seguro|azul seguros|mapfre|tokio marine|bradesco seguros/, 'Seguros'],
  [/emprestimo|financiamento|consignado/, 'Empréstimos e financiamentos'],
  [/leroy|telhanorte|c ?& ?c\b|material de constru|eletricista|encanador/, 'Casa e manutenção'],
  [/doacao|dizimo|oferta|vaquinha/, 'Presentes e doações'],
  [/aplicacao|cdb|tesouro direto|corretora|xp invest|rico |clear /, 'Investimentos'],
  [/rendimento|juros sobre capital|dividendo/, 'Rendimentos'],
  [/restituicao|receita federal/, 'Restituição de IR'],
  [/\bplr\b|bonus|participacao nos lucros/, 'PLR e bônus'],
  [/fgts|seguro.desemprego/, 'FGTS e seguro-desemprego'],
  [/cashback|premio|sorteio/, 'Cashback e prêmios'],
  [/mercado ?livre|mercadolivre|mercado ?pago|\bmeli\b|amazon(?! ?prime)|shopee|shein|aliexpress|magalu|magazine luiza|americanas|casas bahia|temu\b/, 'Compras'],   // lojas online antes de "mercado"
  [/ifood|restaur|lanchon|padaria|pizz|burger|mc ?donald|bk |cafe|bar |rappi|outback|subway|lanches/, 'Alimentação'],
  [/(super|hiper|mini)?mercado(?! ?(livre|pago|\*))|supermerc|mercearia|atacad|assai|carrefour|hortifruti|pao de acucar|sacolao|extra |tenda atacado|savegnago|confianca/, 'Mercado'],
  [/uber|99app|\b99\b|estacion|pedagio|sem parar|conectcar|veloe|metro|onibus|cabify/, 'Transporte'],
  [/netflix|spotify|chatgpt|openai|disney|hbo|max\.com|prime video|amazon prime|youtube|google one|icloud|apple\.com|deezer|globoplay|paramount|microsoft|adobe|canva|claude|anthropic/, 'Assinaturas'],
  [/farmac|drogar|droga|raia|pacheco|hospital|clinic|laborat|unimed|odonto|medic/, 'Saúde'],
  [/aluguel|condominio|iptu/, 'Moradia'],
  [/energia|cpfl|enel|light|sabesp|agua|saneam|gas /, 'Contas da casa'],
  [/escola|faculd|curso|udemy|alura|livrar/, 'Educação'],
  [/cinema|ingresso|show|teatro|parque/, 'Lazer'],
  [/amazon|mercado ?livre|magalu|shopee|shein|aliexpress|americanas|casas bahia|loja/, 'Compras'],
  [/salario|salário|folha|proventos/, 'Salário'],
  [/estorno|reembolso/, 'Reembolso']
];
function adivinharCategoria(desc, catArq, tipo) {
  const cats = categorias();
  if (catArq) { const c = cats.find(x => normTxt(x.nome) === normTxt(catArq)); if (c) return c.id; }
  const t = ' ' + normTxt(desc) + ' ';
  for (const [re, nome] of PALAVRAS_CAT) if (re.test(t)) { const id = catId(nome); if (id) return id; }
  return catId(tipo === 'R' ? 'Outros' : 'Outros');
}
const RE_SALDO = /^(saldo|s a l d o|saldo anterior|saldo do dia|saldo final|saldo inicial|saldo disponivel|saldo bloqueado|total|subtotal|total da fatura|total de|limite)\b/;
const RE_PAGAMENTO = /pagamento (recebido|de fatura|da fatura|efetuado|fatura)|pgto\.? ?fatura|pag\.? fatura|pagto fatura|pagamento cartao|pagamento de cartao/i;

let IMP = null;
function abrirImportacao(destinoInicial, faturaInicial) {
  const cs = cartoes(), ac = contas();
  if (!cs.length && !ac.length) return aviso('Cadastre primeiro o cartão ou a conta que vai receber os lançamentos.');
  IMP = { nome: '', tipo: '', linhas: [], cab: [], map: {}, ofxCartao: false, dest: destinoInicial || (cs[0] ? 'cartao:' + cs[0].id : 'conta:' + ac[0].id), conv: null, convManual: false, fat: faturaInicial || null, futuras: true, marc: null };
  const corpo = `
  <div class="row g-3 align-items-end">
    <div class="col-md-6"><label class="form-label">Arquivo do banco</label>
      <label class="imp-drop" id="impDrop"><input type="file" id="impArq" accept=".csv,.ofx,.qfx,.txt,text/csv" hidden>
        <span class="imp-drop-ic"><i class="bi bi-file-earmark-arrow-up"></i></span><span class="imp-drop-txt"><b id="impArqNome">Escolher arquivo</b><small id="impArqInfo">CSV ou OFX · toque ou arraste aqui</small></span></label></div>
    <div class="col-md-6"><label class="form-label">Importar para <span class="imp-auto d-none" id="impAuto"><i class="bi bi-magic"></i> detectado pelo arquivo</span></label><select class="form-select imp-dest" id="impDest">
      ${cs.length ? `<optgroup label="Cartões (fatura)">${cs.map(c => `<option value="cartao:${c.id}">${esc(c.nome)}${c.final4 ? ' •••• ' + esc(c.final4) : ''}</option>`).join('')}</optgroup>` : ''}
      ${ac.length ? `<optgroup label="Contas (extrato)">${ac.map(a => `<option value="conta:${a.id}">${esc(a.nome)}</option>`).join('')}</optgroup>` : ''}
    </select></div>
  </div>
  <div id="impConf" class="mt-3"></div>
  <div id="impPrev" class="mt-3"></div>
  <div class="text-danger small mt-2" id="erro"></div>`;
  abrirJanela('Importar fatura ou extrato', corpo, `<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button><button type="submit" class="btn btn-warning fw-semibold" id="impBtn" disabled>Importar</button>`, f => {
    $('#impDest').value = IMP.dest;
    const dz = $('#impDrop');
    ['dragenter', 'dragover'].forEach(t => dz.addEventListener(t, ev => { ev.preventDefault(); dz.classList.add('sobre'); }));
    ['dragleave', 'drop'].forEach(t => dz.addEventListener(t, ev => { ev.preventDefault(); dz.classList.remove('sobre'); }));
    dz.addEventListener('drop', ev => { const fl = ev.dataTransfer.files[0]; if (fl) carregarArquivoImp(fl); });
    aoMudar(async e => {
      const t = e && e.target; if (!t) return;
      if (t.id === 'impArq' && e.type === 'change' && t.files[0]) await carregarArquivoImp(t.files[0]);
      else if (t.id === 'impDest') { $('#impAuto').classList.add('d-none'); IMP.dest = t.value; IMP.fat = null; if (!IMP.convManual) IMP.conv = null; IMP.marc = null; IMP.vincMan = {}; renderImp(); }
      else if (t.dataset.map) { IMP.map[t.dataset.map] = t.value === '' ? null : Number(t.value); IMP.marc = null; renderImp(); }
      else if (t.id === 'impConv') { IMP.conv = t.value; IMP.convManual = true; IMP.marc = null; renderImp(); }
      else if (t.id === 'impFat') { IMP.fat = t.value; IMP.marc = null; renderImp(); }
      else if (t.id === 'impFut') { IMP.futuras = t.checked; renderImpPrevia(); }
      else if (t.id === 'impTodos') { IMP.marc = IMP.marc.map((m, i) => IMP.linhasCalc[i].valida && !IMP.linhasCalc[i].dup ? t.checked : false); renderImpPrevia(); }
      else if (t.dataset.lin != null) { IMP.marc[Number(t.dataset.lin)] = t.checked; atualizarBotaoImp(); }
      else if (t.dataset.vchk != null || t.dataset.vsel != null) { const i = Number(t.dataset.vchk ?? t.dataset.vsel); IMP.vincMan = IMP.vincMan || {}; const sel = document.querySelector(`[data-vsel="${i}"]`), chk = document.querySelector(`[data-vchk="${i}"]`);
        if (t.dataset.vsel != null) chk.checked = true; IMP.vincMan[i] = chk.checked ? Number(sel.value) : 0; IMP.marc[i] = true; renderImp(); }
      else if (t.dataset.catlin != null && e.type === 'change') { IMP.catMan = IMP.catMan || {}; IMP.catMan[Number(t.dataset.catlin)] = Number(t.value); IMP.linhasCalc[Number(t.dataset.catlin)].cat = Number(t.value); renderImpPrevia(); }
    });
  }, salvarImportacao, true);
}
async function carregarArquivoImp(file) {
  const txt = await lerTextoArquivo(file);
  IMP.nome = file.name; IMP.marc = null; IMP.fat = null; IMP.catMan = {}; IMP.vincMan = {};
  { const ma = String(file.name).match(/(20\d{2})/); IMP.anoRef = ma ? +ma[1] : null; }
  if (/\.(xlsx?|pdf|ods)$/i.test(file.name)) { $('#erro').textContent = 'Este aplicativo lê arquivos CSV e OFX. No aplicativo ou site do banco, escolha exportar o extrato/fatura em CSV ou OFX (às vezes aparece como "Money", "Quicken" ou "Excel CSV").'; return; }
  $('#erro').textContent = '';
  $('#impArqNome').textContent = file.name; $('#impArqInfo').textContent = (file.size / 1024).toFixed(1).replace('.', ',') + ' KB · toque para trocar';
  $('#impDrop').classList.add('ok');
  if (/<OFX>|<STMTTRN>/i.test(txt) || /\.(ofx|qfx)$/i.test(file.name)) {
    const o = parseOFX(txt);
    IMP.tipo = 'ofx'; IMP.linhas = o.linhas; IMP.ofxCartao = o.cartao; IMP.conv = 'neg_despesa'; IMP.convManual = true;
    if (o.cartao && IMP.dest.startsWith('conta:') && cartoes()[0]) IMP.dest = 'cartao:' + cartoes()[0].id;
    $('#impDest').value = IMP.dest;
  } else {
    const rows = parseCSV(txt);
    let h = rows.slice(0, 30).findIndex(r => { const m = detectarColunas(r); return m.data != null && (m.valor != null || m.credito != null || m.debito != null); });
    IMP.tipo = 'csv';
    if (h < 0) { h = -1; IMP.cab = (rows[0] || []).map((_, i) => 'Coluna ' + (i + 1)); IMP.map = adivinharColunas(rows); }
    else { IMP.cab = rows[h]; IMP.map = detectarColunas(rows[h]); }
    IMP.dados = rows.slice(h + 1);
    IMP.convManual = false; IMP.conv = null;
    // fatura de cartão (ex.: Nubank "date,title,amount"): positivos são compras
    const cabN = (IMP.cab || []).map(x => normTxt(x)).join(',');
    IMP.ehFaturaCsv = /^date,title,amount/.test(cabN) || IMP.map.parcela != null || /final do cartao|nome no cartao|data de compra|cartao/.test(cabN);
  }
  // destino pelo nome do arquivo / banco (ex.: Nubank_2027-01-13.csv → cartão ou conta Nubank)
  const nomeArq = normTxt(file.name).replace(/\.[a-z0-9]+$/, ''), toks = new Set(nomeArq.split(/[^a-z0-9]+/).filter(Boolean)), junto = nomeArq.replace(/[^a-z0-9]/g, '');
  for (const [ab, ext] of Object.entries(APELIDOS_BANCO)) if (toks.has(ab)) ext.split('|').forEach(e => toks.add(e));
  const bate = x => { const b = normTxt(x.banco || ''), n = normTxt(x.nome || ''); const ch = [b, n, n.split(' ')[0]].filter(t => t && t.length >= 2);
    return ch.some(t => { const tj = t.replace(/[^a-z0-9]/g, ''); return toks.has(t) || toks.has(tj) || (tj.length > 3 && junto.includes(tj)); }); };
  if (IMP.tipo === 'csv' && !IMP.ehFaturaCsv && /fatura|cartao|card|credito/.test(nomeArq)) IMP.ehFaturaCsv = true;
  const querCartao = IMP.tipo === 'ofx' ? IMP.ofxCartao : IMP.ehFaturaCsv;
  const cAch = cartoes().find(bate), aAch = contas().find(a => a.tipo !== 'Benefício' && bate(a));
  const novo = querCartao ? (cAch ? 'cartao:' + cAch.id : cartoes()[0] ? 'cartao:' + cartoes()[0].id : null) : (aAch ? 'conta:' + aAch.id : cAch && !contas().length ? 'cartao:' + cAch.id : IMP.dest.startsWith('cartao:') && contas().find(a => a.tipo !== 'Benefício') ? 'conta:' + contas().find(a => a.tipo !== 'Benefício').id : null);
  if (novo && novo !== IMP.dest) { IMP.dest = novo; $('#impDest').value = novo; $('#impAuto').classList.remove('d-none'); }
  renderImp();
}
const APELIDOS_BANCO = { bb: 'banco do brasil|bancodobrasil', cef: 'caixa', caixatem: 'caixa', itau: 'itau', mp: 'mercado pago|mercadopago', mercadopago: 'mercado pago', nu: 'nubank', nubank: 'nubank', santander: 'santander', bradesco: 'bradesco', inter: 'inter|banco inter', c6: 'c6|c6 bank', picpay: 'picpay', pagbank: 'pagbank|pagseguro', pagseguro: 'pagbank|pagseguro', btg: 'btg|btg pactual', xp: 'xp' };
function linhasBrutasImp() {
  if (IMP.tipo === 'ofx') return IMP.linhas;
  const m = IMP.map, g = (r, k) => m[k] != null ? r[m[k]] : '';
  return (IMP.dados || []).map(r => {
    let valor = parseValorBR(g(r, 'valor'));
    if ((!isFinite(valor) || m.valor == null) && (m.credito != null || m.debito != null)) {   // crédito e débito em colunas separadas (Bradesco, BB, Santander…)
      const c = Math.abs(parseValorBR(g(r, 'credito')) || 0), d = Math.abs(parseValorBR(g(r, 'debito')) || 0); valor = c - d || NaN;
    }
    const nat = normTxt(g(r, 'natureza'));                                                         // "D"/"C", "Débito"/"Crédito", "Saída"/"Entrada"
    if (isFinite(valor) && nat) { if (/^(d|deb|debito|saida|s|-)\b/.test(nat) && valor > 0) valor = -valor; else if (/^(c|cred|credito|entrada|e|\+)\b/.test(nat) && valor < 0) valor = -valor; }
    const desc = g(r, 'desc') || (m.desc == null ? r.filter((x, i) => i !== m.data && i !== m.valor && x && !/^[\d.,\-R$\s]+$/.test(x)).join(' ') : '');
    let parcTxt = normTxt(g(r, 'parcela')) === 'unica' ? '' : g(r, 'parcela');
    if (!parcTxt && m.parcela == null) { const x = r.find((v, i) => i !== m.desc && /^\s*parc(ela)?\.?\s*\d{1,2}\s*(\/|de)\s*\d{1,2}\s*$/i.test(v || '')); if (x) parcTxt = x.replace(/^\s*parc(ela)?\.?\s*/i, ''); }   // ex.: Inter "Tipo: Parcela 2/10"
    return { data: parseDataBR(g(r, 'data'), IMP.anoRef), desc, valor, parcelaTxt: parcTxt, catArq: g(r, 'categoria'), id: g(r, 'id') };
  });
}
function calcularImp() {
  const [tp, idS] = IMP.dest.split(':'), id = Number(idS), ehCartao = tp === 'cartao';
  if (!IMP.conv) IMP.conv = ehCartao || IMP.ehFaturaCsv ? 'pos_despesa' : 'neg_despesa';
  const brutas = linhasBrutasImp();
  const c = ehCartao ? cartao(id) : null;
  // nome do arquivo com a data de vencimento (ex.: Nubank_2027-01-13.csv) → fatura de jan/2027
  const mArq = ehCartao && !IMP.fat && String(IMP.nome).match(/(20\d{2})-(\d{2})-\d{2}/);
  if (mArq) IMP.fat = mArq[1] + '-' + mArq[2];
  if (ehCartao && !IMP.fat) {
    const datas = brutas.filter(b => b.data && !lerParcela(b.parcelaTxt, b.desc)).map(b => b.data).sort();
    const ref = datas.pop() || brutas.map(b => b.data).filter(Boolean).sort().pop() || HOJE;
    IMP.fat = faturaDaCompra(c, ref);
  }
  const vistos = new Map(), usados = new Set(), usadosVinc = new Set();
  IMP.linhasCalc = brutas.map((b, idx) => {
    const r = { ...b, valida: !!b.data && isFinite(b.valor) && b.valor !== 0 && !!String(b.desc).trim(), avisos: [] };
    if (r.valida && RE_SALDO.test(normTxt(b.desc))) { r.valida = false; r.avisos.push('linha de saldo/total do extrato (não é lançamento)'); return r; }
    if (!r.valida) { r.avisos.push('linha ignorada (sem data, descrição ou valor)'); return r; }
    const despesa = IMP.conv === 'pos_despesa' ? b.valor > 0 : b.valor < 0;
    r.tipo = despesa ? 'D' : 'R'; r.abs = r2(Math.abs(b.valor));
    r.parc = ehCartao ? lerParcela(b.parcelaTxt, b.desc) : null;
    r.cat = adivinharCategoria(b.desc, b.catArq, r.tipo);
    r.catAuto = r.cat;
    r.pagamento = RE_PAGAMENTO.test(normTxt(b.desc));
    if (r.pagamento) r.avisos.push(ehCartao ? 'pagamento de fatura anterior: registre em Cartões → Pagar' : 'parece pagamento de fatura de cartão');
    r.fatura = ehCartao ? IMP.fat : null;
    const bd = baseDesc(b.desc);
    r.chave = `${IMP.dest}|${b.id ? 'id:' + b.id : `${b.data}|${r.abs}|${bd}|${r.parc ? r.parc.x + '/' + r.parc.y : ''}|${r.fatura || ''}`}`;
    // n-ésima vez que a mesma compra aparece no arquivo (2 cafés iguais no mesmo dia = 2 lançamentos)
    const occ = (vistos.get(r.chave) || 0) + 1; vistos.set(r.chave, occ);
    let dup = Number(DB.valor('SELECT COUNT(*) FROM lancamentos WHERE chave_importacao=?', [r.chave])) >= occ;
    // mesma data/fatura, mesmo valor e descrição parecida (ex.: veio antes por outro arquivo ou formato)
    const cand = ehCartao ? DB.todos('SELECT p.id, p.descricao, p.data, l.importacao_id imp, l.chave_importacao chave FROM parcelas p LEFT JOIN lancamentos l ON l.id=p.lancamento_id WHERE p.origem=\'cartao\' AND p.cartao_id=? AND p.fatura=? AND p.tipo=? AND abs(p.valor-?)<0.005', [id, r.fatura, r.tipo, r.abs])
      : DB.todos('SELECT p.id, p.descricao, p.data, l.importacao_id imp, l.chave_importacao chave FROM parcelas p LEFT JOIN lancamentos l ON l.id=p.lancamento_id WHERE p.origem=\'conta\' AND p.conta_id=? AND p.tipo=? AND abs(p.valor-?)<0.005 AND p.data BETWEEN ? AND ?', [id, r.tipo, r.abs, addDias(b.data, -3), addDias(b.data, 3)]);
    const bc = descCheia(b.desc), parecida = x => { const o = baseDesc(x.descricao), oc = descCheia(x.descricao); if (!o || !bd) return false; const [cur, lon] = oc.length < bc.length ? [oc, bc] : [bc, oc]; return o.startsWith(bd.slice(0, 8)) || bd.startsWith(o.slice(0, 8)) || (cur.length >= 5 && lon.includes(cur)); };
    if (dup) { const x = cand.find(x => !usados.has(x.id) && x.chave === r.chave); if (x) usados.add(x.id); }   // a cópia já importada não conta de novo
    if (!dup) { const x = cand.find(x => !usados.has(x.id) && x.imp != null && (ehCartao || x.data === b.data) && parecida(x)); if (x) { dup = true; usados.add(x.id); } }   // só bloqueia o que veio de importação
    if (!dup && ehCartao && r.parc) {   // parcela futura já criada por um arquivo anterior, com centavos diferentes (o banco arredonda): ajusta o valor
      const tol = Math.max(1, r.abs * 0.03);
      const x = DB.todos("SELECT p.id, p.descricao, p.data, p.valor, l.importacao_id imp, l.chave_importacao chave FROM parcelas p LEFT JOIN lancamentos l ON l.id=p.lancamento_id WHERE p.origem='cartao' AND p.cartao_id=? AND p.fatura=? AND p.numero=? AND p.total_parcelas=? AND p.tipo=? AND abs(p.valor-?)<=?", [id, r.fatura, r.parc.x, r.parc.y, r.tipo, r.abs, tol])
        .find(x => !usados.has(x.id) && parecida(x));
      if (x) { dup = true; usados.add(x.id); if (Math.abs(x.valor - r.abs) >= 0.005) r.ajuste = { id: x.id, de: x.valor, para: r.abs }; }
    }
    if (!dup && !ehCartao && r.tipo === 'R') {
      // renda fixa já confirmada à mão com o mesmo valor, perto da data: já está no aplicativo
      const conf = DB.todos("SELECT id FROM lancamentos WHERE tipo='R' AND pendente=0 AND assinatura_id IS NOT NULL AND conta_id=? AND abs(valor-?)<0.005 AND data BETWEEN ? AND ? AND chave_importacao IS NULL", [id, r.abs, addDias(b.data, -5), addDias(b.data, 5)]).find(x => !usadosVinc.has(x.id));
      if (conf) { dup = true; usadosVinc.add(conf.id); }
    }
    r.dup = dup; if (dup) r.avisos.push('já existe no aplicativo');
    // VINCULAR: em vez de criar um lançamento novo, liga a linha do banco a um que você já tinha (lançado à mão, salário/fixo a confirmar…)
    if (!dup) {
      const dias = x => Math.round(Math.abs(Date.parse(x.data) - Date.parse(b.data)) / 864e5);
      const dica = /salar|folha|pagto|proventos|vencimentos|cred sal|remunera|holerite|dep(osito)? ?(em )?dinh|deposito|\batm\b/.test(normTxt(b.desc));
      const lista = (ehCartao
        ? DB.todos("SELECT p.id pid, l.id, l.descricao, p.valor, p.data, l.pendente, l.assinatura_id, NULL ctipo FROM parcelas p JOIN lancamentos l ON l.id=p.lancamento_id WHERE p.origem='cartao' AND p.cartao_id=? AND p.tipo=? AND p.fatura BETWEEN ? AND ? AND l.importacao_id IS NULL AND l.chave_importacao IS NULL", [id, r.tipo, addM(r.fatura, -1), addM(r.fatura, 1)])
        : DB.todos("SELECT NULL pid, l.id, l.descricao, l.valor, l.data, l.pendente, l.assinatura_id, c.tipo ctipo FROM lancamentos l LEFT JOIN contas c ON c.id=l.conta_id WHERE l.tipo=? AND l.cartao_id IS NULL AND l.importacao_id IS NULL AND l.chave_importacao IS NULL AND l.data BETWEEN ? AND ? AND (l.conta_id=? OR l.conta_id IS NULL OR c.tipo='Carteira' OR l.pendente=1) AND (c.tipo IS NULL OR c.tipo<>'Benefício')", [r.tipo, addDias(b.data, -15), addDias(b.data, 15), id]))
        .map(x => ({ ...x, dif: Math.abs(x.valor - r.abs) / Math.max(x.valor, 0.01), dd: dias(x), nome: parecida(x) }))
        .filter(x => x.dif <= (r.tipo === 'R' ? 0.5 : 0.35) && !usadosVinc.has(x.pid || x.id))
        .map(x => ({ ...x, auto: (x.pendente && (dica ? x.dif <= 0.5 : x.dif <= 0.1)) || (x.dif < 0.005 && (x.dd <= 5 || x.nome)) || (dica && x.ctipo === 'Carteira' && x.dif <= 0.25) }))
        .sort((p1, p2) => (p2.auto - p1.auto) || (p1.dif - p2.dif) || (p1.dd - p2.dd)).slice(0, 8);
      if (lista.length) {
        r.cands = lista;
        const man = IMP.vincMan && IMP.vincMan[idx];
        const esc1 = man === undefined ? lista.find(x => x.auto) : man ? lista.find(x => (x.pid || x.id) === man) : null;
        if (esc1) { usadosVinc.add(esc1.pid || esc1.id); r.vinc = esc1; r.cat = DB.valor('SELECT categoria_id FROM lancamentos WHERE id=?', [esc1.id]) || r.cat; }
      }
    }
    if (!dup && occ > 1) r.avisos.push('repetida no arquivo');
    return r;
  });
  if (!IMP.marc) IMP.marc = IMP.linhasCalc.map(r => r.valida && !r.dup && !r.pagamento);
  IMP.catMan = IMP.catMan || {}; IMP.linhasCalc.forEach((r, i) => { if (IMP.catMan[i]) r.cat = IMP.catMan[i]; });
  return { ehCartao, id, c };
}
function renderImp() {
  if (!IMP.tipo) return;
  const { ehCartao, c } = calcularImp();
  const opcCol = k => `<select class="form-select form-select-sm imp-map" data-map="${k}"><option value="">—</option>${IMP.cab.map((h, i) => `<option value="${i}" ${IMP.map[k] === i ? 'selected' : ''}>${esc(nomeColuna(h, i))}</option>`).join('')}</select>`;
  const fats = ehCartao ? Array.from({ length: 10 }, (_, i) => addM(IMP.fat, i - 6)) : [];
  const colOk = IMP.tipo === 'ofx' || (IMP.map.data != null && (IMP.map.valor != null || IMP.map.credito != null || IMP.map.debito != null) && IMP.map.desc != null);
  $('#impConf').innerHTML = `
  <div class="imp-conf">
    <div class="imp-arq-info"><i class="bi ${IMP.tipo === 'ofx' ? 'bi-filetype-xml' : 'bi-filetype-csv'}"></i><div><b>${IMP.tipo === 'ofx' ? 'Arquivo OFX' : 'Arquivo CSV'}</b><small>${IMP.tipo.toUpperCase()}${IMP.tipo === 'ofx' && IMP.ofxCartao ? ' de cartão de crédito' : IMP.ehFaturaCsv ? ' · fatura de cartão' : ''} · ${IMP.linhasCalc.length} linha(s)</small></div>
      <span class="status ${colOk ? 'st-paga' : 'st-vencida'} ms-auto"><i class="bi ${colOk ? 'bi-check-circle' : 'bi-exclamation-circle'}"></i> ${colOk ? 'colunas reconhecidas' : 'confira as colunas'}</span></div>
    ${IMP.tipo === 'csv' ? `<details class="imp-cols" ${colOk ? '' : 'open'}><summary><i class="bi bi-layout-three-columns"></i> Colunas do arquivo <small>${colOk ? 'detectadas automaticamente · ajustar' : 'escolha quais colunas usar'}</small><i class="bi bi-chevron-down seta"></i></summary>
    <div class="row g-2 pt-2">
      <div class="col-6 col-lg-3"><label class="form-label small mb-1">Data</label>${opcCol('data')}</div>
      <div class="col-6 col-lg-3"><label class="form-label small mb-1">Descrição</label>${opcCol('desc')}</div>
      <div class="col-6 col-lg-3"><label class="form-label small mb-1">Valor</label>${opcCol('valor')}</div>
      <div class="col-6 col-lg-3"><label class="form-label small mb-1">Parcela</label>${opcCol('parcela')}</div>
      <div class="col-6 col-md-3"><label class="form-label small mb-1">Categoria do banco</label>${opcCol('categoria')}</div>
      <div class="col-6 col-md-3"><label class="form-label small mb-1">Crédito (se separado)</label>${opcCol('credito')}</div>
      <div class="col-6 col-md-3"><label class="form-label small mb-1">Débito (se separado)</label>${opcCol('debito')}</div>
      <div class="col-6 col-md-3"><label class="form-label small mb-1">Tipo D/C</label>${opcCol('natureza')}</div>
    </div></details>` : ''}
    <div class="row g-2">
      <div class="col-md-6"><label class="form-label small mb-1">Valores positivos no arquivo são</label><select class="form-select form-select-sm" id="impConv">
        <option value="pos_despesa" ${IMP.conv === 'pos_despesa' ? 'selected' : ''}>Gastos (fatura)</option>
        <option value="neg_despesa" ${IMP.conv === 'neg_despesa' ? 'selected' : ''}>Entradas (extrato)</option></select></div>
      ${ehCartao ? `<div class="col-md-6"><label class="form-label small mb-1">Lançar na fatura de</label><select class="form-select form-select-sm" id="impFat">${fats.map(k => `<option value="${k}" ${k === IMP.fat ? 'selected' : ''}>${rotMes(k)} — vence ${rotData(vencimento(c, k))}</option>`).join('')}</select></div>
      <div class="col-12"><div class="form-check"><input class="form-check-input" type="checkbox" id="impFut" ${IMP.futuras ? 'checked' : ''}><label class="form-check-label small" for="impFut">Criar as parcelas futuras das compras parceladas (ex.: “Parcela 2/10” gera as parcelas 3 a 10 nas próximas faturas). Ao importar as próximas faturas, essas parcelas são reconhecidas como já existentes.</label></div></div>` : ''}
    </div>
  </div>`;
  renderImpPrevia();
}

/* ---------- seletor de categoria (lista bonita com ícones, busca e cores) ---------- */
function seletorCategoria(ancora, lista, atual, aoEscolher) {
  document.querySelector('.catpop')?.remove();
  const grupo = { D: 'Despesas', R: 'Receitas', A: 'Despesas e receitas' };
  const pop = document.createElement('div'); pop.className = 'catpop'; pop.setAttribute('role', 'dialog');
  const itens = q => { const n = normTxt(q || ''); const L = lista.filter(c => !n || normTxt(c.nome).includes(n)); const tipos = [...new Set(L.map(c => c.tipo))];
    return L.length ? tipos.map(tp => `${tipos.length > 1 ? `<div class="catpop-grupo">${grupo[tp] || ''}</div>` : ''}${L.filter(c => c.tipo === tp).map(c => `<button type="button" class="catpop-item ${c.id === atual ? 'sel' : ''}" data-cid="${c.id}" style="--cc:${corCategoria(c.nome)}"><span class="catpop-ic"><i class="bi ${iconeCategoria(c.nome)}"></i></span><span class="catpop-nome">${esc(c.nome)}</span>${c.id === atual ? '<i class="bi bi-check-lg catpop-ok"></i>' : ''}</button>`).join('')}`).join('')
      : '<div class="catpop-vazio"><i class="bi bi-search"></i> Nenhuma categoria com esse nome</div>'; };
  pop.innerHTML = `<div class="catpop-topo"><b><i class="bi bi-tags"></i> Categoria</b><button type="button" class="btn-close" aria-label="Fechar"></button></div>
    <div class="catpop-busca"><i class="bi bi-search"></i><input type="search" placeholder="Buscar categoria" autocomplete="off"></div><div class="catpop-lista">${itens('')}</div>`;
  (ancora.closest('.modal-content') || document.body).appendChild(pop);
  const celular = window.innerWidth < 576;
  const posicionar = () => { if (celular) { pop.classList.add('folha'); return; } const r = ancora.getBoundingClientRect(), h = Math.min(420, window.innerHeight - 24), w = 290;
    let top = r.bottom + 6; if (top + h > window.innerHeight - 12) top = Math.max(12, r.top - h - 6);
    Object.assign(pop.style, { top: top + 'px', left: Math.max(12, Math.min(r.left, window.innerWidth - w - 12)) + 'px', width: w + 'px', maxHeight: h + 'px' }); };
  posicionar();
  let fundo = null; if (celular) { fundo = document.createElement('div'); fundo.className = 'catpop-fundo'; pop.before(fundo); fundo.onclick = () => fechar(); }
  const busca = pop.querySelector('input'), lst = pop.querySelector('.catpop-lista');
  const fechar = () => { pop.remove(); fundo?.remove(); document.removeEventListener('pointerdown', fora, true); window.removeEventListener('resize', fechar); ancora.focus?.(); };
  const fora = e => { if (!pop.contains(e.target) && !ancora.contains(e.target) && e.target !== fundo) fechar(); };
  setTimeout(() => document.addEventListener('pointerdown', fora, true), 0); window.addEventListener('resize', fechar);
  pop.querySelector('.btn-close').onclick = fechar;
  busca.oninput = () => { lst.innerHTML = itens(busca.value); };
  pop.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); fechar(); }
    if (e.key === 'Enter') { e.preventDefault(); const b = lst.querySelector('.catpop-item'); if (b) b.click(); } }, true);
  lst.addEventListener('click', e => { const b = e.target.closest('[data-cid]'); if (!b) return; fechar(); aoEscolher(Number(b.dataset.cid)); });
  if (!celular) setTimeout(() => busca.focus(), 30);
  lst.querySelector('.sel')?.scrollIntoView({ block: 'center' });
}
// os campos "Categoria" dos formulários (select comum) ganham o mesmo seletor
function enfeitarSelectsCategoria(raiz) {
  raiz.querySelectorAll('select[name="categoria_id"]:not(.d-none):not([data-enfeitado])').forEach(sel => {
    sel.dataset.enfeitado = '1'; sel.classList.add('cat-sel-oculto');
    const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'cat-sel-bt';
    const pintar = () => { const o = sel.options[sel.selectedIndex], nome = o ? o.textContent.trim() : 'Escolher'; bt.style.setProperty('--cc', o ? corCategoria(nome) : '#868e96'); bt.innerHTML = `<span class="catpop-ic"><i class="bi ${o ? iconeCategoria(nome) : 'bi-tag'}"></i></span><span class="flex-grow-1 text-start text-truncate">${esc(nome)}</span><i class="bi bi-chevron-down opacity-50"></i>`; };
    pintar(); sel.after(bt); sel.addEventListener('change', pintar);
    new MutationObserver(pintar).observe(sel, { childList: true });
    bt.onclick = () => { const ids = [...sel.options].map(o => Number(o.value)).filter(Boolean), todas = todasCategorias();
      seletorCategoria(bt, ids.map(id => todas.find(c => c.id === id)).filter(Boolean), Number(sel.value), id => { sel.value = String(id); sel.dispatchEvent(new Event('change', { bubbles: true })); pintar(); }); };
  });
}
document.addEventListener('shown.bs.modal', e => enfeitarSelectsCategoria(e.target));
// rodapé das janelas: se os botões não couberem, os secundários (Excluir, Arquivar…) viram só ícone; se ainda não couber, quebra em 2 linhas
function ajustarRodape(ft) {
  if (!ft || !ft.offsetParent) return;
  ft.classList.remove('rod-compacto', 'rod-quebra');
  const secund = [...ft.querySelectorAll('.btn')].filter(b => b.type !== 'submit' && !b.matches('[data-bs-dismiss]') && b.querySelector('i.bi'));
  secund.forEach(b => { const t = b.textContent.trim(); if (t && !b.title) b.title = t; if (t && !b.getAttribute('aria-label')) b.setAttribute('aria-label', t); });
  const cabe = () => ft.scrollWidth <= ft.clientWidth + 1 && [...ft.children].every(c => c.getBoundingClientRect().right <= ft.getBoundingClientRect().right + 1 && c.getBoundingClientRect().left >= ft.getBoundingClientRect().left - 1);
  if (cabe()) return;
  if (secund.length) { ft.classList.add('rod-compacto'); if (cabe()) return; }
  ft.classList.add('rod-quebra');
}
const ajustarRodapes = () => document.querySelectorAll('.modal.show .modal-footer').forEach(ajustarRodape);
document.addEventListener('show.bs.modal', e => { const ft = e.target.querySelector('.modal-footer'); [0, 60, 200].forEach(t => setTimeout(() => ajustarRodape(ft), t)); });
document.addEventListener('shown.bs.modal', e => { const ft = e.target.querySelector('.modal-footer'); ajustarRodape(ft); if (ft && !ft._obs) { ft._obs = new MutationObserver(() => requestAnimationFrame(() => ajustarRodape(ft))); ft._obs.observe(ft, { childList: true, subtree: true, characterData: true }); } });
window.addEventListener('resize', () => requestAnimationFrame(ajustarRodapes));

document.addEventListener('click', e => { const bt = e.target.closest('[data-catpick]'); if (!bt || !IMP || !IMP.linhasCalc) return; const i = Number(bt.dataset.catpick), r = IMP.linhasCalc[i];
  seletorCategoria(bt, todasCategorias().filter(c => (c.ativo !== 0 && (c.tipo === r.tipo || c.tipo === 'A')) || c.id === r.cat), r.cat, id => { IMP.catMan = IMP.catMan || {}; IMP.catMan[i] = id; r.cat = id; renderImpPrevia(); }); });
document.addEventListener('hide.bs.modal', () => document.querySelector('.catpop')?.remove());
function renderImpPrevia() {
  const L = IMP.linhasCalc, cats = todasCategorias(), nomeCat = id => cats.find(c => c.id === id)?.nome || '';
  const validas = L.filter(r => r.valida);
  const sel = L.filter((r, i) => IMP.marc[i]), sai = r2(sel.filter(r => r.tipo === 'D').reduce((a, r) => a + r.abs, 0)), ent = r2(sel.filter(r => r.tipo === 'R').reduce((a, r) => a + r.abs, 0));
  const nDup = L.filter(r => r.dup).length, nIgn = L.filter(r => !r.valida).length;
  $('#impPrev').innerHTML = !L.length ? '<p class="mini vazio-p">Nenhuma linha encontrada no arquivo.</p>' : `
  <div class="imp-resumo" id="impResumo">
    <div><small>Selecionados${L.some(r => r.vinc) ? ` · <i class="bi bi-link-45deg"></i>${L.filter(r => r.vinc).length} vinculado(s)` : ''}</small><b>${sel.length} <span>de ${validas.length}</span></b></div>
    <div class="neg-c"><small>Gastos</small><b>${dinheiro(sai)}</b></div>
    <div class="pos-c"><small>Entradas</small><b>${dinheiro(ent)}</b></div>
    ${nDup || nIgn ? `<div class="av-c"><small>Fora</small><b>${nDup ? nDup + ' já no aplicativo' : ''}${nDup && nIgn ? ' · ' : ''}${nIgn ? nIgn + ' inválida(s)' : ''}</b></div>` : ''}
  </div>
  <div class="imp-tudo-ja d-none" id="impTudoJa"><i class="bi bi-check2-circle"></i><div><b>Tudo deste arquivo já está no app.</b><div class="mini">Todos os lançamentos deste arquivo já foram importados antes. Nada será duplicado.</div></div></div>
  <div class="imp-tabela"><table class="table align-middle mb-0">
    <thead><tr><th style="width:36px"><input class="form-check-input" type="checkbox" id="impTodos" ${validas.some(r => !r.dup) && validas.filter(r => !r.dup).every((r) => IMP.marc[L.indexOf(r)]) ? 'checked' : ''} aria-label="Marcar todas"></th><th>Data</th><th>Descrição</th><th>Categoria</th><th class="text-end">Valor</th></tr></thead>
    <tbody>${L.map((r, i) => { const cn = r.valida ? nomeCat(r.cat) : ''; return `<tr class="${r.valida ? '' : 'imp-inval'} ${r.dup ? 'imp-dup' : ''} ${r.vinc ? 'imp-vinculada' : ''}">
      <td>${r.dup ? '<i class="bi bi-lock-fill imp-cadeado" title="Já está no aplicativo: não será importado de novo"></i>' : `<input class="form-check-input" type="checkbox" data-lin="${i}" ${IMP.marc[i] ? 'checked' : ''} ${r.valida ? '' : 'disabled'}>`}</td>
      <td class="text-nowrap imp-data">${r.data ? rotData(r.data).slice(0, 5) + '<small>/' + r.data.slice(2, 4) + '</small>' : '—'}</td>
      <td class="imp-desc"><span>${esc(r.desc)}</span>${r.parc ? ` <span class="imp-parc">${r.parc.x}/${r.parc.y}</span>` : ''}${r.ajuste ? ` <span class="imp-tag imp-tag-aj" title="O banco arredondou diferente: o valor da parcela será corrigido"><i class="bi bi-pencil"></i> corrigir ${dinheiro(r.ajuste.de)} → ${dinheiro(r.ajuste.para)}</span>` : r.dup ? ' <span class="imp-tag imp-tag-dup"><i class="bi bi-check2-all"></i> já importado</span>' : r.avisos.includes('repetida no arquivo') ? ' <span class="imp-tag imp-tag-rep"><i class="bi bi-files"></i> repete no arquivo</span>' : ''}<div class="imp-cat-m">${cn ? `<button type="button" class="imp-cat" style="--cc:${corCategoria(cn)}" data-catpick="${i}" title="Trocar categoria"><i class="bi ${iconeCategoria(cn)}"></i><span>${esc(cn)}</span><i class="bi bi-chevron-down imp-cat-seta"></i></button>` : ''}</div>${r.avisos.filter(a => !/já existe no aplicativo|repetida no arquivo|parecido com/.test(a)).length ? `<div class="imp-aviso"><i class="bi ${r.dup ? 'bi-files' : r.pagamento ? 'bi-credit-card' : 'bi-exclamation-triangle'}"></i> ${esc(r.avisos.filter(a => !/já existe no aplicativo|repetida no arquivo|parecido com/.test(a)).join(' · '))}</div>` : ''}</td>
      <td class="imp-col-cat">${cn ? `<button type="button" class="imp-cat" style="--cc:${corCategoria(cn)}" data-catpick="${i}" title="Trocar categoria"><i class="bi ${iconeCategoria(cn)}"></i><span>${esc(cn)}</span><i class="bi bi-chevron-down imp-cat-seta"></i></button>` : ''}</td>
      <td class="valor text-end ${r.tipo === 'R' ? 'pos' : ''}">${r.valida ? (r.tipo === 'R' ? '+ ' : '− ') + dinheiro(r.abs) : esc(String(r.valor))}</td></tr>${r.cands && !r.dup ? `<tr class="imp-vinc-tr ${r.vinc ? 'imp-vinculada' : ''}"><td></td><td colspan="4"><div class="imp-vinc ${r.vinc ? 'on' : ''}"><label class="imp-vinc-chk"><input class="form-check-input" type="checkbox" data-vchk="${i}" ${r.vinc ? 'checked' : ''}><i class="bi bi-link-45deg"></i> ${r.vinc ? 'Vinculado a' : 'Vincular a'}</label><select class="form-select form-select-sm" data-vsel="${i}">${r.cands.map(x => `<option value="${x.pid || x.id}" ${r.vinc && (r.vinc.pid || r.vinc.id) === (x.pid || x.id) ? 'selected' : ''}>${(() => { const cel = window.innerWidth < 576, n = cel ? 18 : 28; return esc(x.descricao.length > n ? x.descricao.slice(0, n - 1) + '…' : x.descricao) + (cel ? '' : ' · ' + rotData(x.data).slice(0, 5)) + ' · ' + dinheiro(x.valor).replace(/\s/g, ' ') + (x.pendente ? ' ⏳' : ''); })()}</option>`).join('')}</select></div></td></tr>` : ''}`; }).join('')}</tbody></table></div>
  <p class="mini mt-2 mb-0"><i class="bi bi-lightbulb me-1"></i>A categoria é sugerida pela descrição: toque nela para trocar antes de importar. O que já está no aplicativo fica <b>bloqueado</b> <i class="bi bi-lock-fill"></i>. Se a linha for algo que você já tinha lançado (à mão, salário, fixo), marque <b>Vincular a</b> e escolha qual: ele é atualizado com o valor e a data do banco, sem duplicar.</p>`;
  atualizarBotaoImp();
}
function atualizarBotaoImp() {
  const sel = IMP.linhasCalc.filter((r, i) => IMP.marc[i]);
  const sai = r2(sel.filter(r => r.tipo === 'D').reduce((a, r) => a + r.abs, 0)), ent = r2(sel.filter(r => r.tipo === 'R').reduce((a, r) => a + r.abs, 0));
  const b = $('#impBtn'); if (!b) return;
  const tudoJa = !sel.length && IMP.linhasCalc.length && IMP.linhasCalc.filter(r => r.valida).every(r => r.dup);
  const ja = $('#impTudoJa'); if (ja) ja.classList.toggle('d-none', !tudoJa);
  const nAj = IMP.linhasCalc.filter(r => r.ajuste).length;
  if (ja && nAj) ja.classList.add('d-none');
  b.disabled = !sel.length && !nAj;
  b.innerHTML = !sel.length && nAj ? `<i class="bi bi-pencil me-1"></i>Corrigir ${nAj} valor${nAj > 1 ? 'es' : ''}` : sel.length ? `<i class="bi bi-download me-1"></i>Importar ${sel.length}<span class="d-none d-sm-inline"> lançamento${sel.length > 1 ? 's' : ''}</span>` : 'Importar';
  const rs = $('#impResumo'); if (rs) { const t = rs.querySelectorAll('b'); t[0].innerHTML = `${sel.length} <span>de ${IMP.linhasCalc.filter(r => r.valida).length}</span>`; t[1].textContent = dinheiro(sai); t[2].textContent = dinheiro(ent); }
}
async function salvarImportacao() {
  if (!IMP || !IMP.linhasCalc) { $('#erro').textContent = 'Escolha o arquivo.'; return false; }
  const sel = IMP.linhasCalc.filter((r, i) => IMP.marc[i] && r.valida), ajustes = IMP.linhasCalc.filter(r => r.ajuste);
  if (!sel.length && !ajustes.length) { $('#erro').textContent = 'Marque ao menos uma linha.'; return false; }
  if (ajustes.length) await DB.transacao(() => ajustes.forEach(r => { DB.exec('UPDATE lancamentos SET valor=round(valor+?,2) WHERE id=(SELECT lancamento_id FROM parcelas WHERE id=?)', [r2(r.ajuste.para - r.ajuste.de), r.ajuste.id]); DB.exec('UPDATE parcelas SET valor=? WHERE id=?', [r.ajuste.para, r.ajuste.id]); }));
  if (!sel.length) { const [tp0, id0] = IMP.dest.split(':'); if (tp0 === 'cartao') { V.cartao = Number(id0); V.fatura = IMP.fat; V.tela = 'cartoes'; } aviso(`${ajustes.length} valor(es) de parcela corrigido(s) para bater com o banco.`); IMP = null; return; }
  const [tp, idS] = IMP.dest.split(':'), id = Number(idS), ehCartao = tp === 'cartao';
  const destNome = ehCartao ? 'Cartão ' + (cartao(id)?.nome || '') + ' · fatura ' + rotMes(IMP.fat) : 'Conta ' + (conta(id)?.nome || '');
  const sql = 'INSERT INTO parcelas(lancamento_id,tipo,descricao,numero,total_parcelas,valor,categoria_id,origem,conta_id,cartao_id,fatura,data) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)';
  await DB.transacao(() => {
    const iid = DB.exec('INSERT INTO importacoes(arquivo,destino,qtd) VALUES (?,?,?)', [IMP.nome, destNome, sel.length]);
    for (const r of sel) {
      if (r.vinc) {   // liga ao lançamento que já existia: o valor e a data passam a ser os do banco
        if (r.vinc.pid) { DB.exec('UPDATE parcelas SET valor=?, data=? WHERE id=?', [r.abs, r.data, r.vinc.pid]); const l = DB.um('SELECT parcelas, valor FROM lancamentos WHERE id=?', [r.vinc.id]); DB.exec('UPDATE lancamentos SET chave_importacao=?, pendente=0' + (l && l.parcelas <= 1 ? ', valor=?, data=?' : '') + ' WHERE id=?', l && l.parcelas <= 1 ? [r.chave, r.abs, r.data, r.vinc.id] : [r.chave, r.vinc.id]); DB.exec('UPDATE parcelas SET pendente=0 WHERE lancamento_id=?', [r.vinc.id]); }
        else { confirmarLancBD(r.vinc.id, { valor: r.abs, data: r.data, conta_id: id }); DB.exec("UPDATE lancamentos SET chave_importacao=?, forma=CASE WHEN forma='dinheiro' THEN 'transferencia' ELSE forma END WHERE id=?", [r.chave, r.vinc.id]); }   // dinheiro depositado no banco: deixa de aparecer como "Dinheiro"
        continue;
      }
      const desc = String(r.desc).trim().slice(0, 120);
      const n = r.parc ? r.parc.y : 1;
      const forma = ehCartao ? (r.parc ? 'credito_parcelado' : 'credito') : /pix/i.test(desc) ? 'pix' : /boleto|transf|ted|doc\b/i.test(desc) ? 'transferencia' : 'debito';
      const lid = DB.exec('INSERT INTO lancamentos(tipo,descricao,valor,data,categoria_id,forma,conta_id,cartao_id,parcelas,juros_mes,observacao,importacao_id,chave_importacao) VALUES (?,?,?,?,?,?,?,?,?,0,?,?,?)',
        [r.tipo, desc, r.parc ? r2(r.abs * n) : r.abs, r.data, r.cat, forma, ehCartao ? null : id, ehCartao ? id : null, n, 'Importado de ' + IMP.nome, iid, r.chave]);
      if (ehCartao) {
        const base = r.parc ? desc.replace(/\s*[-–]?\s*parc(?:ela)?\.?\s*\d{1,2}\s*(?:\/|de)\s*\d{1,2}/i, '').replace(/\s*\(?\b\d{1,2}\/\d{1,2}\)?\s*$/, '').trim() || desc : desc;
        DB.exec(sql, [lid, r.tipo, r.parc ? `${base} (${r.parc.x}/${n})` : desc, r.parc ? r.parc.x : 1, n, r.abs, r.cat, 'cartao', null, id, IMP.fat, r.data]);
        if (r.parc && IMP.futuras) for (let j = r.parc.x + 1; j <= n; j++) DB.exec(sql, [lid, r.tipo, `${base} (${j}/${n})`, j, n, r.abs, r.cat, 'cartao', null, id, addM(IMP.fat, j - r.parc.x), r.data]);
      } else {
        DB.exec(sql, [lid, r.tipo, desc, 1, 1, r.abs, r.cat, 'conta', id, null, null, r.data]);
      }
    }
  });
  if (ehCartao) { V.cartao = id; V.fatura = IMP.fat; V.tela = 'cartoes'; } else { V.tela = 'lancamentos'; V.mes = ym(sel.map(r => r.data).sort().pop()); }
  aviso(`${sel.length} lançamento(s) importado(s)${ajustes.length ? ` e ${ajustes.length} valor(es) corrigido(s)` : ''}.`);
  IMP = null;
}
function telaImportar() {
  const cs = cartoes(), ac = contas();
  const imps = DB.todos('SELECT i.*, (SELECT COUNT(*) FROM lancamentos l WHERE l.importacao_id=i.id) n FROM importacoes i ORDER BY i.id DESC LIMIT 30');
  const pronto = cs.length || ac.length;
  const tipos = [['Banco do Brasil', 'OFX · CSV'], ['Nubank', 'CSV · OFX'], ['C6 Bank', 'CSV'], ['Caixa Tem', 'OFX · CSV']];
  return `<h1 class="h4 fw-bold mb-3">Importar fatura ou extrato</h1>
  <section class="destaque destaque-fig mb-3"><i class="bi bi-cloud-arrow-up fig-marca"></i>
    ${pronto ? `<button class="btn btn-dark btn-lg w-100" data-acao="importar"><i class="bi bi-file-earmark-arrow-up me-2"></i>Escolher arquivo</button>`
      : `<div class="d-grid d-sm-flex gap-2"><button class="btn btn-dark" data-acao="novoCartao"><i class="bi bi-credit-card me-1"></i>Cadastrar cartão</button><button class="btn btn-dark" data-acao="novaConta"><i class="bi bi-bank me-1"></i>Cadastrar conta</button></div>`}
  </section>
  <div class="row g-3">
    <div class="col-lg-6"><section class="painel h-100"><h2>Tipo de arquivo</h2>
      ${tipos.map(([bco, t]) => `<div class="linha">${seloBanco(bco)}<div class="meio"><div class="t">${bco}</div></div><b class="small">${t}</b></div>`).join('')}
    </section></div>
    <div class="col-lg-6"><section class="painel h-100"><h2>Importações feitas</h2>
      ${imps.length ? imps.map(i => `<div class="linha"><div class="meio"><div class="t">${esc(i.arquivo)}</div><div class="mini">${esc(i.destino)} · ${esc(i.data)} · ${i.n} lançamento(s)</div></div>
        <button class="btn btn-sm btn-outline-danger" data-acao="desfazerImportacao" data-id="${i.id}">Desfazer</button></div>`).join('') : '<p class="mini mb-0 vazio-p">Nenhuma importação ainda.</p>'}
    </section></div>
  </div>`;
}
async function desfazerImportacao(id) {
  if (!confirm('Desfazer esta importação? Todos os lançamentos vindos desse arquivo serão removidos.')) return;
  await DB.transacao(() => {
    DB.todos('SELECT id FROM lancamentos WHERE importacao_id=?', [id]).forEach(x => excluirLancamentoBD(x.id));
    DB.exec('DELETE FROM importacoes WHERE id=?', [id]);
  });
  aviso('Importação desfeita.'); render();
}


/* ============================================================
   AJUSTES / BACKUP
   ============================================================ */
let eventoInstalar = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); eventoInstalar = e; if (V.tela === 'ajustes') render(); });

function telaAjustes() {
  const cats = DB.todos('SELECT * FROM categorias WHERE COALESCE(ativo,1)=1 ORDER BY nome');
  const n = DB.um('SELECT (SELECT COUNT(*) FROM lancamentos) l, (SELECT COUNT(*) FROM parcelas) p, (SELECT COUNT(*) FROM cartoes) c, (SELECT COUNT(*) FROM contas) a');
  return `<h1 class="h4 fw-bold mb-3">Ajustes</h1>
  <div class="row g-3">
    ${typeof blocoAcessoAjustes === 'function' ? blocoAcessoAjustes() : ''}
    ${typeof blocoDriveAjustes === 'function' ? blocoDriveAjustes() : ''}
    <div class="col-12"><section class="painel"><h2><i class="bi bi-palette me-1"></i>Aparência</h2>
      <div class="seg w-100" role="group" aria-label="Tema">
        ${[['claro', 'bi-sun-fill', 'Claro'], ['escuro', 'bi-moon-stars-fill', 'Escuro'], ['auto', 'bi-circle-half', 'Automático']].map(([v, ic, n]) => `<button type="button" class="seg-btn flex-fill ${temaAtual() === v ? 'ativo' : ''}" data-acao="temaEscolhido" data-id="${v}" aria-pressed="${temaAtual() === v}"><i class="bi ${ic} me-1"></i>${n}</button>`).join('')}
      </div>
      <p class="mini mt-2 mb-0">Também dá para trocar pelo botão de sol/lua no topo da tela. “Automático” segue o tema do celular ou do computador.</p>
    </section></div>
    <div class="col-lg-6"><section class="painel h-100"><h2><i class="bi bi-eye-slash me-1"></i>Privacidade</h2>
      <div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="chkPrivado" ${PRIVADO ? 'checked' : ''}><label class="form-check-label" for="chkPrivado">Esconder os valores (R$ •••••)</label></div>
      <p class="mini mt-2 mb-0">Útil para usar o aplicativo em público ou mostrar a tela para alguém. Fica ligado até você desligar, inclusive ao abrir o aplicativo de novo. Atalho: o botão de olho <i class="bi bi-eye"></i> no topo. Os campos dos formulários continuam mostrando o que você digita.</p>
    </section></div>
    <div class="col-lg-6"><section class="painel h-100"><h2><i class="bi bi-bell me-1"></i>Notificações</h2>
      <div class="row g-2 mb-2">
        <div class="col-sm-6"><label class="form-label small">Avisar da fatura (dias antes)</label><select class="form-select form-select-sm" data-cfg="dias_fatura">${[1, 2, 3, 5, 7, 10].map(d => `<option ${Number(cfg('dias_fatura', 5)) === d ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
        <div class="col-sm-6"><label class="form-label small">Avisar quando o limite passar de</label><select class="form-select form-select-sm" data-cfg="limite_pct">${[60, 70, 80, 90].map(d => `<option value="${d}" ${Number(cfg('limite_pct', 80)) === d ? 'selected' : ''}>${d}%</option>`).join('')}</select></div>
        <div class="col-sm-6"><label class="form-label small">Saldo baixo do benefício (VA/VR) abaixo de</label><select class="form-select form-select-sm" data-cfg="saldo_benef_min">${[20, 50, 100, 150, 200].map(d => `<option value="${d}" ${Number(cfg('saldo_benef_min', 50)) === d ? 'selected' : ''}>R$ ${d}</option>`).join('')}</select></div>
      </div>
      ${'Notification' in window ? (Notification.permission === 'granted'
        ? `<div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="chkNotSis" data-cfg="notif_sistema" ${cfg('notif_sistema', '1') === '1' ? 'checked' : ''}><label class="form-check-label" for="chkNotSis">Mostrar também como notificação do celular/computador</label></div>`
        : `<button class="btn btn-sm btn-outline-dark" data-acao="pedirNotifSistema"><i class="bi bi-bell me-1"></i>Permitir notificações do celular/computador</button>`) : ''}
      <p class="mini mt-2 mb-0">Os avisos ficam no sino <i class="bi bi-bell"></i> do topo e no Painel. Eles são verificados quando o aplicativo está aberto: abra o aplicativo todo dia para não perder nada.${location.protocol === 'file:' ? ' Abrindo pelo arquivo, alguns navegadores não permitem as notificações do sistema; nesse caso, use o sino.' : ''}</p>
    </section></div>
    <div class="col-lg-6">${blocoLogos()}</div>
    <div class="col-lg-6"><section class="painel h-100"><div class="d-flex align-items-center mb-2"><h2 class="mb-0"><i class="bi bi-clock-history me-1"></i>Últimas cópias de segurança</h2>
      <button class="btn btn-sm btn-success ms-auto" data-acao="backupAgora"><i class="bi bi-shield-check"></i>Fazer agora</button></div>
      <div id="listaBackups"><p class="mini mb-0">Carregando…</p></div>
      <p class="mini mt-2 mb-0">O aplicativo guarda sozinho uma cópia por dia e antes de restaurar ou apagar (ficam os 10 últimos, neste aparelho).</p></section></div>
    <div class="col-lg-6"><section class="painel h-100"><h2><i class="bi bi-database me-1"></i>Banco de dados SQLite</h2>
      <p class="mini">Neste aparelho: ${n.a} conta(s), ${n.c} cartão(ões), ${n.l} lançamento(s), ${n.p} parcela(s). Os dados ficam só aqui — cada aparelho tem o seu banco.</p>
      <div class="d-flex flex-wrap gap-2">
        <button class="btn btn-dark" data-acao="exportarBanco"><i class="bi bi-download me-1"></i>Baixar cópia (.sqlite)</button>
        <label class="btn btn-outline-dark mb-0"><i class="bi bi-upload me-1"></i>Restaurar cópia<input type="file" id="arquivoBanco" accept=".sqlite,.db,.sqlite3,application/octet-stream" hidden></label>
        <button class="btn btn-outline-secondary" data-acao="exportarCsv"><i class="bi bi-filetype-csv me-1"></i>Exportar CSV</button>
      </div>
      <p class="mini mt-2 mb-0">Última cópia: <b>${cfg('ultimo_backup', null) ? rotData(cfg('ultimo_backup', null)) : 'nenhum'}</b>. Para passar os dados do celular para o PC (ou o contrário): baixe a cópia em um aparelho e use “Restaurar cópia” no outro. O arquivo .sqlite também abre no DB Browser for SQLite.</p>
    </section></div>
    <div class="col-lg-6"><section class="painel h-100"><h2><i class="bi bi-tags me-1"></i>Categorias</h2>
      <div class="cat-resumo mb-3">${[['D', 'Despesas', 'bi-arrow-up-circle'], ['R', 'Receitas', 'bi-arrow-down-circle'], ['A', 'Ambos', 'bi-arrow-left-right']].filter(([t]) => cats.some(c => c.tipo === t)).map(([t, r, ic]) => `<div><i class="bi ${ic}"></i><b>${cats.filter(c => c.tipo === t).length}</b><span>${r}</span></div>`).join('')}</div>
      <div class="d-flex flex-wrap gap-2"><button class="btn btn-dark btn-sm" data-acao="listaCategorias"><i class="bi bi-list-ul me-1"></i>Ver categorias</button><button class="btn btn-outline-dark btn-sm" data-acao="novaCategoria"><i class="bi bi-plus-lg me-1"></i>Nova categoria</button></div>
    </section></div>
    <div class="col-lg-6"><section class="painel h-100"><div class="d-flex justify-content-between align-items-center mb-2"><h2 class="mb-0"><i class="bi bi-people me-1"></i>Pessoas</h2><button class="btn btn-sm btn-dark" data-acao="novaPessoa"><i class="bi bi-plus-lg"></i> Pessoa</button></div>
      ${(() => { const tem = titular() && titular() !== 'Eu'; let prot = false; try { const a = JSON.parse(cfg('acesso', 'null') || 'null'); prot = !!(a && a.ativo && a.senha); } catch (e) { /* sem acesso */ } return `<div class="linha clicavel titular-linha ${tem ? '' : 'sem-nome'}" data-acao="irSeguranca" title="Dados do usuário principal: edite em Acesso e segurança">${typeof avatar === 'function' ? avatar('grande') : '<div class="ic"><i class="bi bi-person-check"></i></div>'}
        <div class="meio"><div class="t">${tem ? esc(titular()) : 'Seu nome ainda não foi definido'} <span class="status st-paga ms-1">Você</span></div>
        <div class="mini"><i class="bi bi-person-lock"></i> usuário principal${prot ? ' · protegido por senha' : ''} · ${tem ? `nos lançamentos: “${esc(rotuloEu())}”` : '<b>toque para definir em Acesso e segurança</b>'}</div></div>
        <span class="trava-tit" title="Vem da conta de acesso"><i class="bi bi-lock-fill"></i></span></div>`; })()}
      ${pessoasCad().length ? pessoasCad().map(p => `<div class="linha clicavel" data-acao="editarPessoa" data-id="${p.id}"><div class="ic"><i class="bi bi-person"></i></div><div class="meio"><div class="t">${esc(p.nome)}</div><div class="mini">${esc(p.relacao || '')}${p.relacao ? ' · ' : ''}${p.reembolsa ? 'costuma me reembolsar' : 'não reembolsa'}</div></div></div>`).join('')
        : '<p class="mini mb-0 vazio-p">Cadastre quem aparece nos seus gastos (Pai, Mãe…). Nos lançamentos, basta tocar no nome.</p>'}
    </section></div>
    <div class="col-lg-6"><section class="painel h-100"><h2><i class="bi bi-wallet2 me-1"></i>Formas de pagamento</h2>
      ${formas().filter(x => [...FORMAS_CONTA, ...FORMAS_CARTAO].includes(x.codigo)).map(x => `<div class="form-check form-switch mb-2"><input class="form-check-input" type="checkbox" role="switch" id="fp_${x.codigo}" data-forma="${x.codigo}" ${x.ativo === 0 ? '' : 'checked'}><label class="form-check-label" for="fp_${x.codigo}">${esc(x.nome)}</label></div>`).join('')}
      <p class="mini mb-0">Desligadas não aparecem nos lançamentos (ficam em Arquivados).</p></section></div>
    <div class="col-lg-6"><section class="painel h-100"><h2><i class="bi bi-exclamation-triangle me-1"></i>Outros</h2>
      <div class="d-flex flex-wrap gap-2">
        <button class="btn btn-outline-secondary" data-acao="exemplo">Carregar dados de exemplo</button>
        <button class="btn btn-outline-danger" data-acao="zerar">Apagar todos os dados</button>
      </div>
      <p class="mini mt-2 mb-0">Os dados de exemplo são somados aos que já existem. Antes de apagar tudo, baixe uma cópia de segurança.</p>
      <p class="mini mt-3 mb-0">Versão do aplicativo: <b>${APP_VERSAO}</b></p>
    </section></div>
  </div>`;
}
function baixar(nome, bytes, tipo) {
  const url = URL.createObjectURL(new Blob([bytes], { type: tipo }));
  const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function exportarCsv() {
  const rows = DB.todos(`SELECT p.data, p.descricao, CASE p.tipo WHEN 'D' THEN 'Despesa' ELSE 'Receita' END tipo, p.valor, p.numero, p.total_parcelas, c.nome categoria,
    COALESCE(f.nome, CASE WHEN p.renegociacao_id IS NOT NULL THEN 'Renegociação' END) forma, ct.nome conta, cr.nome cartao, p.fatura
    FROM parcelas p LEFT JOIN categorias c ON c.id=p.categoria_id LEFT JOIN lancamentos l ON l.id=p.lancamento_id LEFT JOIN formas_pagamento f ON f.codigo=l.forma
    LEFT JOIN contas ct ON ct.id=p.conta_id LEFT JOIN cartoes cr ON cr.id=p.cartao_id ORDER BY p.data`);
  const cab = ['Data', 'Descrição', 'Tipo', 'Valor', 'Parcela', 'De', 'Categoria', 'Forma', 'Conta', 'Cartão', 'Fatura'];
  const cel = v => { const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = '﻿' + [cab.join(';'), ...rows.map(r => Object.values(r).map(cel).join(';'))].join('\r\n');
  baixar(`financas-${HOJE}.csv`, csv, 'text/csv;charset=utf-8');
}

async function carregarExemplo() {
  const m = ym(HOJE), menos = n => addDias(HOJE, -n);
  await DB.transacao(() => {
    const a1 = DB.exec('INSERT INTO contas(nome,banco,tipo,saldo_inicial) VALUES (?,?,?,?)', ['Conta corrente (exemplo)', 'Banco do Brasil', 'Conta corrente', 2500]);
    DB.exec('INSERT INTO contas(nome,tipo,saldo_inicial) VALUES (?,?,?)', ['Carteira (exemplo)', 'Carteira', 150]);
    const vr = DB.exec('INSERT INTO contas(nome,banco,tipo,saldo_inicial) VALUES (?,?,?,?)', ['Pluxee Refeição (exemplo)', 'Pluxee', 'Benefício', 180]);
    const va = DB.exec('INSERT INTO contas(nome,banco,tipo,saldo_inicial) VALUES (?,?,?,?)', ['Pluxee Alimentação (exemplo)', 'Pluxee', 'Benefício', 95]);
    const c1 = DB.exec('INSERT INTO cartoes(nome,bandeira,final4,limite,dia_fechamento,dia_vencimento,cor,banco) VALUES (?,?,?,?,?,?,?,?)', ['Cartão roxo (exemplo)', 'Mastercard', '4417', 6000, 3, 10, '#5b2bb5', 'Nubank']);
    const c2 = DB.exec('INSERT INTO cartoes(nome,bandeira,final4,limite,dia_fechamento,dia_vencimento,cor,banco) VALUES (?,?,?,?,?,?,?,?)', ['Cartão preto (exemplo)', 'Visa', '8820', 4000, 25, 5, '#101418', 'C6 Bank']);
    const pcx = DB.exec('INSERT INTO bens(tipo,subtipo,nome,marca,modelo,ano,placa,combustivel,valor_compra,data_compra,valor_atual,km_inicial) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', ['veiculo', 'Moto', 'PCX (exemplo)', 'Honda', 'PCX 160', '2024', 'ABC1D23', 'Gasolina', 21000, addMData(HOJE, -8), 19500, 8000]);
    DB.exec('INSERT INTO lembretes_bem(bem_id,tipo_gasto,intervalo_km,intervalo_meses) VALUES (?,?,?,?)', [pcx, 'Troca de óleo', 3000, 6]);
    const casa = DB.exec('INSERT INTO bens(tipo,subtipo,nome,uso,valor_compra,data_compra,valor_atual,area_m2) VALUES (?,?,?,?,?,?,?,?)', ['imovel', 'Casa', 'Minha casa (exemplo)', 'Casa própria (quitada)', 280000, '2019-05-10', 340000, 120]);
    const L = [
      { tipo: 'D', descricao: 'Mercado do mês', valor: 640.35, data: m + '-06', cat: 'Mercado', forma: 'debito', conta_id: a1 },
      { tipo: 'D', descricao: 'Almoço', valor: 42.9, data: menos(2), cat: 'Alimentação', forma: 'beneficio', conta_id: vr },
      { tipo: 'D', descricao: 'Notebook', valor: 3999, data: addMData(HOJE, -2), cat: 'Compras', forma: 'credito_parcelado', cartao_id: c1, parcelas: 10 },
      { tipo: 'D', descricao: 'Celular', valor: 1800, data: HOJE, cat: 'Compras', forma: 'pix_parcelado', conta_id: a1, parcelas: 6, juros_mes: 2.49, primeira_parcela: addMData(HOJE, 1) },
      { tipo: 'D', descricao: 'Restaurante', valor: 186.4, data: menos(3), cat: 'Alimentação', forma: 'credito', cartao_id: c1 },
      { tipo: 'D', descricao: 'Abastecimento PCX', valor: 31.6, data: menos(40), cat: 'Veículos', forma: 'pix', conta_id: a1, bem_id: pcx, tipo_gasto: 'Combustível', km: 8200, litros: 5.1, comb_tipo: 'Gasolina', tanque_cheio: 1 },
      { tipo: 'D', descricao: 'Abastecimento PCX', valor: 32.4, data: menos(25), cat: 'Veículos', forma: 'pix', conta_id: a1, bem_id: pcx, tipo_gasto: 'Combustível', km: 8455, litros: 5.25, comb_tipo: 'Gasolina', tanque_cheio: 1 },
      { tipo: 'D', descricao: 'Abastecimento PCX', valor: 31.9, data: menos(8), cat: 'Veículos', forma: 'credito', cartao_id: c1, bem_id: pcx, tipo_gasto: 'Combustível', km: 8702, litros: 5.15, comb_tipo: 'Gasolina', tanque_cheio: 1 },
      { tipo: 'D', descricao: 'Troca de óleo PCX', valor: 95, data: menos(30), cat: 'Veículos', forma: 'debito', conta_id: a1, bem_id: pcx, tipo_gasto: 'Troca de óleo', km: 8300, itens: [{ descricao: 'Óleo 0,8 L', valor: 55 }, { descricao: 'Mão de obra', valor: 40 }] },
      { tipo: 'D', descricao: 'Pneu traseiro PCX', valor: 289, data: menos(60), cat: 'Veículos', forma: 'credito', cartao_id: c2, bem_id: pcx, tipo_gasto: 'Pneu', km: 8050, pneu_pos: 'Traseiro', pneu_vida_km: 15000 },
      { tipo: 'D', descricao: 'Conta de energia', valor: 212.4, data: menos(5), cat: 'Contas da casa', forma: 'debito', conta_id: a1, bem_id: casa, tipo_gasto: 'Energia' }
    ];
    L.forEach(x => {
      const d = Object.assign({ conta_id: null, cartao_id: null, parcelas: 1, juros_mes: 0, primeira_parcela: null, observacao: 'Dado de exemplo' }, x, { categoria_id: catId(x.cat) });
      const lid = inserirLancamento(d);
      (x.itens || []).forEach(it => DB.exec('INSERT INTO itens_servico(lancamento_id, descricao, valor) VALUES (?,?,?)', [lid, it.descricao, it.valor]));
    });
    // fixos: ChatGPT (com IOF), Wellhub meu e do meu pai (ele reembolsa), IPTU anual em 3x
    DB.exec('INSERT INTO assinaturas(descricao,valor,iof_pct,taxa_fixa,forma,cartao_id,dia,categoria_id,inicio) VALUES (?,?,?,?,?,?,?,?,?)', ['ChatGPT Plus (exemplo)', 99.9, 3.5, 0, 'credito', c1, 15, catId('Assinaturas'), m]);
    DB.exec('INSERT INTO assinaturas(descricao,valor,forma,cartao_id,dia,categoria_id,inicio) VALUES (?,?,?,?,?,?,?)', ['Wellhub – meu plano (exemplo)', 119.9, 'credito', c1, 5, catId('Saúde'), m]);
    DB.exec("INSERT OR IGNORE INTO pessoas(nome, relacao, reembolsa) VALUES ('Pai', 'Pai', 1)");
    DB.exec('INSERT INTO assinaturas(descricao,valor,forma,cartao_id,dia,categoria_id,inicio,para_quem,reemb_pessoa) VALUES (?,?,?,?,?,?,?,?,?)', ['Wellhub – plano do pai (exemplo)', 119.9, 'credito', c1, 5, catId('Saúde'), m, 'Pai', 'Pai']);
    DB.exec("INSERT INTO assinaturas(descricao,valor,forma,conta_id,dia,categoria_id,inicio,periodo,mes,parcelas_ano,bem_id,tipo_gasto) VALUES (?,?,?,?,?,?,?,'anual',?,?,?,?)", ['IPTU (exemplo)', 1260, 'transferencia', a1, 10, catId('Impostos e taxas'), m, 2, 3, casa, 'IPTU']);
    // salário com holerite e recarga do VR
    const emp = DB.exec("INSERT INTO empresas(nome, cargo, jornada, vinculo) VALUES ('Empresa Exemplo Ltda', 'Analista', 220, 'CLT')");
    DB.exec("INSERT INTO assinaturas(tipo,descricao,fonte,valor,bruto,holerite,forma,conta_id,dia,dia_util,categoria_id,inicio,empresa_id) VALUES ('R',?,?,?,?,?,?,?,?,?,?,?," + emp + ")",
      ['Salário (exemplo)', 'Empresa Exemplo Ltda', 5200, 6500, JSON.stringify([{ t: 'D', nome: 'INSS', valor: 720 }, { t: 'D', nome: 'IRRF', valor: 455 }, { t: 'D', nome: 'Plano de saúde', valor: 125 }]), 'transferencia', a1, 5, 1, catId('Salário'), m]);
    DB.exec("INSERT INTO assinaturas(tipo,descricao,fonte,valor,forma,conta_id,dia,dia_util,categoria_id,inicio,empresa_id) VALUES ('R',?,?,?,?,?,?,?,?,?,?)", ['Vale-refeição', 'Empresa Exemplo Ltda', 600, 'beneficio', vr, 1, 1, catId('Benefícios (VR/VA)'), m, emp]);
    DB.exec("INSERT INTO assinaturas(tipo,descricao,fonte,valor,forma,conta_id,dia,dia_util,categoria_id,inicio,empresa_id) VALUES ('R',?,?,?,?,?,?,?,?,?,?)", ['Vale-alimentação', 'Empresa Exemplo Ltda', 450, 'beneficio', va, 1, 1, catId('Benefícios (VR/VA)'), m, emp]);
    DB.exec("UPDATE contas SET benef_pagador='empresa', benef_empresa_id=? WHERE id IN (?,?)", [emp, vr, va]);
    gerarAssinaturas();
  });
  aviso('Dados de exemplo carregados.'); render();
}

/* ============================================================
   JANELA, AVISOS E EVENTOS
   ============================================================ */
let modal = null, aoSalvarAtual = null, aoMudarAtual = null;
const aoMudar = fn => { aoMudarAtual = fn; };
const botoesPadrao = t => `<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button><button type="submit" class="btn btn-warning fw-semibold">${t}</button>`;
// ícone do cabeçalho de cada janela, pelo assunto do título
// ícone e cor do cabeçalho de cada janela, pelo assunto do título
const ICONES_JANELA = [[/ajustar saldo/i, 'bi-sliders', '#1c7ed6'], [/^importar/i, 'bi-file-earmark-arrow-up', '#1098ad'], [/apagar todos/i, 'bi-exclamation-octagon', '#e03131'], [/código de recupera|senha|acesso e seg|biometria/i, 'bi-shield-lock', '#f08c00'], [/foto de perfil|seu nome|^conta/i, 'bi-person-circle', '#2366c4'], [/aparelhos/i, 'bi-arrow-repeat', '#1a73e8'], [/google drive|frase do backup/i, 'bi-google', '#1a73e8'], [/recebimento/i, 'bi-cash-stack', '#2f9e44'], [/ipva|licenciamento/i, 'bi-receipt', '#e8590c'], [/lançamento|gasto|abastec/i, 'bi-receipt-cutoff', '#4c8bf5'], [/fatura|pagamento|pagar/i, 'bi-check2-circle', '#2f9e44'], [/renegoc|rotativo/i, 'bi-arrow-repeat', '#e03131'],
  [/cartão|bandeira/i, 'bi-credit-card-2-front', '#7048e8'], [/conta|banco/i, 'bi-bank', '#1c7ed6'], [/empresa/i, 'bi-buildings', '#2f9e44'], [/plano|atendimento|saúde/i, 'bi-heart-pulse', '#e64980'], [/salário|renda|recebimento|vale/i, 'bi-cash-stack', '#2f9e44'], [/fixo|assinatura/i, 'bi-calendar2-check', '#0ca678'],
  [/veículo|moto|carro/i, 'bi-car-front', '#f08c00'], [/imóvel|bem/i, 'bi-house-door', '#a5682a'], [/lembrete|manuten/i, 'bi-tools', '#495057'], [/km/i, 'bi-speedometer2', '#f08c00'], [/reembolso|receber/i, 'bi-arrow-return-left', '#0c8599'],
  [/pessoa|titular/i, 'bi-person', '#d6336c'], [/categoria/i, 'bi-tags', '#ae3ec9'], [/notifica|aviso/i, 'bi-bell', '#f59f00'], [/importa/i, 'bi-file-earmark-arrow-up', '#1098ad'], [/mais opções/i, 'bi-grid-3x3-gap', '#4c8bf5'], [/calendário/i, 'bi-calendar3', '#e8590c']];
function abrirJanela(titulo, corpo, rodape, aoMontar, aoSalvar, grande) {
  $('#janela .modal-dialog').classList.toggle('modal-xl', !!grande);
  const [tit, ...sub] = String(titulo).split(' – ');
  $('#janelaTitulo').textContent = tit;
  $('#janelaSub').textContent = sub.join(' – ');
  const [, ic, cor] = ICONES_JANELA.find(([re]) => re.test(titulo)) || [0, 'bi-pencil-square', '#4c8bf5'];
  $('#janelaIc').innerHTML = `<i class="bi ${ic}"></i>`;
  const modo = /código de recupera|^importar/i.test(tit) ? '' : /^(nov[oa]|cadastr|adicionar|importar)/i.test(tit) ? 'novo' : /^editar/i.test(tit) ? 'editar' : '';
  const ct = $('#janelaForm'); ct.style.setProperty('--jc', cor); ct.dataset.modo = modo;
  $('#janelaModo').textContent = modo === 'novo' ? 'Novo cadastro' : modo === 'editar' ? 'Editando' : '';
  $('#janelaModo').className = 'janela-modo ' + modo;
  $('#janelaCorpo').innerHTML = corpo;
  $('#janelaRodape').innerHTML = rodape;
  aoSalvarAtual = aoSalvar; aoMudarAtual = null;
  modal = modal || new bootstrap.Modal('#janela');
  modal.show();
  if (aoMontar) aoMontar($('#janelaForm'));
}
function fecharJanela() { modal && modal.hide(); }
const modalAberto = () => !!document.querySelector('#janela.show');
$('#janelaForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!aoSalvarAtual) return fecharJanela();
  const btn = e.submitter; if (btn) btn.disabled = true;
  try {
    const r = await aoSalvarAtual($('#janelaForm'));
    if (r !== false) { fecharJanela(); render(); }
  } catch (err) { console.error(err); const el = $('#erro'); if (el) el.textContent = 'Erro ao salvar: ' + err.message; }
  finally { if (btn) btn.disabled = false; }
});
['input', 'change'].forEach(tipo => $('#janelaForm').addEventListener(tipo, ev => { if (aoMudarAtual) aoMudarAtual(ev); }));
$('#janela').addEventListener('hidden.bs.modal', () => { aoMudarAtual = null; });
$('#janela').addEventListener('shown.bs.modal', () => { if (matchMedia('(pointer:fine)').matches) $('#janelaCorpo input:not([type=radio]),#janelaCorpo select')?.focus(); });

// mensagens de erro do navegador/banco em inglês viram português
const TRAD_ERROS = [[/failed to fetch|networkerror|network request failed|load failed/i, 'sem conexão com a internet'], [/foreign key constraint failed/i, 'este item está sendo usado por outros registros'],
  [/unique constraint failed/i, 'já existe um registro igual'], [/file is not a database|database disk image is malformed|not a database/i, 'o arquivo não é um banco de dados válido'],
  [/quotaexceeded|quota exceeded|storage.*full/i, 'sem espaço no aparelho'], [/notallowederror|not allowed|permission denied/i, 'operação cancelada ou não permitida pelo aparelho'],
  [/aborterror|the operation was aborted|aborted/i, 'operação cancelada'], [/timeout|timed out/i, 'demorou demais para responder'], [/popup.*(closed|blocked)/i, 'a janela do Google foi fechada ou bloqueada'],
  [/invalid_client|unauthorized_client|origin_mismatch/i, 'ID do cliente do Google inválido ou endereço não autorizado'], [/access_denied/i, 'acesso negado pela conta Google'],
  [/cannot read propert(y|ies) of (null|undefined)|is not a function|is not defined|unexpected token|syntaxerror/i, 'erro interno: tente de novo; se continuar, recarregue o aplicativo']];
const traduzirErro = m => {
  const t = String(m || ''), hit = TRAD_ERROS.find(([re]) => re.test(t)); if (!hit) return t;
  const k = t.indexOf(': '), pre = k > 0 ? t.slice(0, k) : '';            // mantém o começo em português ("Não foi possível restaurar: ...")
  return pre && /[áéíóúãõçê]|não|erro|falh|sem |cópia|backup|google/i.test(pre) ? pre + ': ' + hit[1] : hit[1].charAt(0).toUpperCase() + hit[1].slice(1) + '.';
};
function aviso(msg) {
  msg = traduzirErro(msg);
  const el = document.createElement('div');
  el.className = 'toast align-items-center text-bg-dark border-0';
  el.setAttribute('role', 'status');
  el.innerHTML = `<div class="d-flex"><div class="toast-body"></div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Fechar"></button></div>`;
  el.querySelector('.toast-body').textContent = msg;
  $('#avisos').appendChild(el);
  const t = new bootstrap.Toast(el, { delay: 3000 }); t.show();
  el.addEventListener('hidden.bs.toast', () => el.remove());
}

const ACOES = {
  tema: () => { const ordem = ['auto', 'claro', 'escuro']; const novo = ordem[(ordem.indexOf(temaAtual()) + 1) % 3]; aplicarTema(novo); aviso({ auto: 'Tema automático (segue o aparelho)', claro: 'Tema claro', escuro: 'Tema escuro' }[novo]); if (V.tela === 'ajustes') render(); },
  temaEscolhido: (id) => { aplicarTema(id); render(); },
  privacidade: () => { PRIVADO = !PRIVADO; try { localStorage.setItem('mf.privado', PRIVADO ? '1' : '0'); } catch (e) { /* ignora */ } render(); aviso(PRIVADO ? 'Valores escondidos (modo privacidade).' : 'Valores visíveis.'); },
  notificacoes: () => abrirNotificacoes(),
  abrirNotif: i => { const n = NOTIFS[Number(i)]; if (!n || !n.acao) return; fecharJanela(); Object.assign(V, { tela: n.acao.tela, cartao: n.acao.cartao ?? V.cartao, fatura: n.acao.fatura ?? (n.acao.cartao ? null : V.fatura), bem: n.acao.bem ?? null }); try { localStorage.setItem('mf.tela', V.tela); } catch (e) { /* ignora */ } render(); window.scrollTo(0, 0); },
  dispensarNotif: async i => { const n = NOTIFS[Number(i)]; if (!n) return; await DB.transacao(() => DB.exec('INSERT OR REPLACE INTO notificacoes_lidas(chave) VALUES (?)', [n.chave])); render(); abrirNotificacoes(); },
  dispensarTodas: async () => { await DB.transacao(() => NOTIFS.forEach(n => DB.exec('INSERT OR REPLACE INTO notificacoes_lidas(chave) VALUES (?)', [n.chave]))); fecharJanela(); render(); aviso('Avisos dispensados.'); },
  pedirNotifSistema: async () => { if (!('Notification' in window)) return aviso('Este navegador não oferece notificações do sistema.'); const r = await Notification.requestPermission(); aviso(r === 'granted' ? 'Notificações do sistema ativadas.' : 'O navegador não permitiu as notificações.'); render(); },
  mais: () => abrirJanela('Mais opções', `<div class="grade-mais">${MENU.filter(m => !m[4]).map(([id, n, , ic]) => `<button type="button" class="${V.tela === id ? 'active' : ''}" data-acao="ir" data-id="${id}" data-bs-dismiss="modal">${iconeMenu(ic)}${n}</button>`).join('')}</div>`, '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Fechar</button>', null, null),
  gPer: v => { V.gPer = v; render(); },
  detalheCategoria: n => detalheCategoria(n),
  editarLancamentoDeModal: id => { fecharJanela(); setTimeout(() => abrirLancamento(Number(id)), 350); },
  abrirBem: id => { V.bem = Number(id); V.ano = null; render(); window.scrollTo(0, 0); },
  voltarBens: () => { V.bem = null; V.ano = null; render(); },
  novoBem: t => abrirBem(null, t),
  editarBem: id => abrirBem(Number(id)),
  gastoBem: id => abrirLancamento(null, padraoGastoBem(bem(Number(id)))),
  abastecer: id => abrirLancamento(null, padraoGastoBem(bem(Number(id)), 'Combustível')),
  novoKm: id => abrirKm(Number(id)),
  novoBancoBand: t => abrirBancoBand(t),
  editarBancoBand: ref => { const [t, ...n] = ref.split('|'); abrirBancoBand(t, n.join('|')); },
  removerLogo: async ref => { const [tipo, nome] = ref.split('|'); await DB.transacao(() => DB.exec('DELETE FROM config WHERE chave=?', [chaveLogo(tipo, nome)])); LOGOS = null; aviso('Logo removido.'); render(); },
  ipvaLic: id => abrirIpvaLic(Number(id)),
  colarCalendario: id => abrirColarCalendario(id),
  editarIpvaAno: () => abrirColarCalendario(anoIpvaAtual()),
  editarLic: () => abrirLicCalendario(),
  editarKm: id => abrirKm(null, Number(id)),
  novoLembrete: id => abrirLembrete(Number(id)),
  editarLembrete: id => abrirLembrete(null, Number(id)),
  fixoBem: id => { const b = bem(Number(id)); abrirAssinatura(null, { bem_id: b.id, descricao: '', categoria_id: catId(b.tipo === 'veiculo' ? 'Impostos e taxas' : b.tipo === 'imovel' ? 'Impostos e taxas' : 'Outros'), tipo_gasto: b.tipo === 'veiculo' ? 'IPVA' : b.tipo === 'imovel' ? 'IPTU' : '', periodo: 'anual', parcelas_ano: 1 }); },
  aluguelRecebido: id => { const b = bem(Number(id)); abrirSalario(null, { descricao: 'Aluguel recebido – ' + b.nome, fonte: '', valor: '', bruto: null, holerite: null, categoria_id: catId('Aluguel recebido'), dia: 10, dia_util: 0, bem_id: b.id }); },
  anoAnterior: () => { V.ano = String(Number(V.ano || HOJE.slice(0, 4)) - 1); render(); },
  anoProximo: () => { V.ano = String(Number(V.ano || HOJE.slice(0, 4)) + 1); render(); },
  novoAReceber: () => abrirReembolso(null),
  editarReembolso: id => abrirReembolso(Number(id)),
  receberItem: id => abrirReceber([Number(id)]),
  receberPessoa: p => abrirReceber(reembolsosPendentes().filter(r => r.pessoa === p).map(r => r.id)),
  editarCategoria: id => abrirCategoria(Number(id)),
  novaCategoria: () => abrirCategoria(null),
  listaCategorias: () => abrirCategorias(),
  editarCategoriaL: id => abrirCategoria(Number(id), true),
  novaCategoriaL: () => abrirCategoria(null, true, ($('#janelaForm [name=filtro]:checked') || {}).value === 'R' ? 'R' : 'D'),
  editarPagamento: id => abrirPagamento(Number(id)),
  reativar: ref => { const [t, ...r] = ref.split(':'); reativar(t, t === 'formas' ? r.join(':') : Number(r[0])); },
  arquivar: ref => { const [t, id] = ref.split(':'); arquivar(t, Number(id)); },
  excluirDefinitivo: ref => excluirDefinitivo(ref),
  ajustarSaldo: id => abrirAjusteSaldo(Number(id)),
  novaPessoa: () => abrirPessoa(null),
  editarTitular: () => abrirJanela('Seu nome', `<label class="form-label">Nome completo</label><input class="form-control" name="nome" maxlength="80" value="${esc(titular())}"><div class="mini mt-2">É o mesmo nome da sua conta de acesso (tela de entrar, topo e menu). Nos lançamentos aparece o primeiro nome: “${esc(rotuloEu())}”.</div><div class="text-danger small mt-2" id="erro"></div>`, botoesPadrao('Salvar'), null, async f => {
    const n = f.nome.value.trim(); if (!n) { $('#erro').textContent = 'Informe o nome.'; return false; }
    if (typeof salvarNomeTitular === 'function') await salvarNomeTitular(n); else await DB.transacao(() => setCfg('titular_nome', n)); aviso('Nome salvo: vale para a conta de acesso e para os lançamentos.');
  }),
  editarPessoa: id => abrirPessoa(Number(id)),
  bancoRapido: b => abrirConta(null, { banco: b, tipo: b === 'Caixa Tem' ? 'Conta digital' : 'Conta corrente', nome: b }),
  ir: id => { V.tela = id; V.bem = null; V.ano = null; try { localStorage.setItem('mf.tela', id); } catch (e) { /* ignora */ } render(); window.scrollTo(0, 0); },
  mesAnterior: () => { V.mes = addM(V.mes, -1); render(); },
  mesProximo: () => { V.mes = addM(V.mes, 1); render(); },
  mesAtual: () => { V.mes = ym(HOJE); render(); },
  novoLancamento: () => abrirLancamento(null),
  editarLancamento: id => { if (!id) return; const l = DB.um('SELECT pendente FROM lancamentos WHERE id=?', [Number(id)]); return l && l.pendente ? abrirConfirmar(Number(id)) : abrirLancamento(Number(id)); },
  confirmar: id => abrirConfirmar(Number(id)),
  editarLancPendente: id => abrirLancamento(Number(id)),
  novaReceitaAReceber: () => abrirLancamento(null, { tipo: 'R', a_receber: 1, data: HOJE, categoria_id: catId('Renda extra') }),
  confirmarRapido: async id => { const l = DB.um('SELECT tipo FROM lancamentos WHERE id=?', [Number(id)]); if (l && l.tipo === 'R') return abrirConfirmar(Number(id)); await confirmarLanc(Number(id)); },   // receita: o valor pode variar, então pergunta quanto caiu
  novoCartao: () => abrirCartao(null),
  editarCartao: id => abrirCartao(Number(id)),
  selCartao: id => { V.cartao = Number(id); V.fatura = null; render(); },
  abrirFatura: (id, el) => { if (!id) return; V.cartao = Number(id); V.fatura = el.dataset.k || null; ACOES.ir('cartoes'); },
  faturaAnterior: () => { V.fatura = addM(V.fatura, -1); render(); },
  faturaProxima: () => { V.fatura = addM(V.fatura, 1); render(); },
  pagarFatura, renegociarFatura, rotativoFatura,
  excluirPagamento: async id => { if (!confirm('Excluir este pagamento?')) return; await DB.transacao(() => DB.exec('DELETE FROM pagamentos_fatura WHERE id=?', [Number(id)])); render(); },
  desfazerReneg: async id => {
    if (!confirm('Desfazer esta renegociação? As parcelas geradas e os acertos serão removidos e a fatura volta a ficar em aberto.')) return;
    await DB.transacao(() => { const r = Number(id); DB.exec('DELETE FROM parcelas WHERE renegociacao_id=?', [r]); DB.exec('DELETE FROM pagamentos_fatura WHERE renegociacao_id=?', [r]); DB.exec('DELETE FROM renegociacoes WHERE id=?', [r]); });
    aviso('Renegociação desfeita.'); render();
  },
  novaConta: () => abrirConta(null),
  novaAssinatura: () => abrirAssinatura(null),
  novoPlano: t => abrirPlano(null, t || 'saude'),
  planoDaEmpresa: id => abrirPlano(null, 'saude', { pagador: 'empresa', empresa_id: Number(id) }),
  editarPlano: id => abrirPlano(Number(id)),
  novoAtendimento: t => abrirAtendimento(null, t),
  editarAtendimento: id => abrirAtendimento(Number(id)),
  fSaude: t => { V.fSaude = t; render(); },
  fLanc: t => { V.fLanc = t; render(); },
  novaEmpresa: () => abrirEmpresa(null),
  editarEmpresa: id => abrirEmpresa(Number(id)),
  editarAssinatura: id => { const a = DB.um('SELECT tipo, regra, bem_id, empresa_id FROM assinaturas WHERE id=?', [Number(id)]); if (!a) return; if (a.empresa_id && empresa(a.empresa_id)) return abrirEmpresa(a.empresa_id); if (['ipva_sp', 'lic_sp'].includes(a.regra) && a.bem_id) return abrirIpvaLic(a.bem_id); return a.tipo === 'R' ? abrirSalario(Number(id)) : abrirAssinatura(Number(id)); },
  novoSalario: () => abrirSalario(null),
  novoRecebimento: tipo => abrirRecebimento(null, tipo),
  escolherRecebimento: () => {
    const ops = [['Hora extra', 'bi-clock-history', '#f08c00'], ['Comissão', 'bi-graph-up-arrow', '#7048e8'], ['13º salário – 1ª parcela', 'bi-gift', '#e64980'], ['13º salário – 2ª parcela', 'bi-gift-fill', '#e64980'], ['Férias', 'bi-sun', '#f59f00'], ['Adiantamento', 'bi-skip-forward', '#1c7ed6'], ['Outro', 'bi-three-dots', '#495057']];
    abrirJanela('Novo recebimento – escolha o tipo', `<div class="grade-escolha">${ops.map(([t, ic, cor]) => `<button type="button" class="escolha" style="--ac:${cor}" data-acao="novoRecebimento" data-id="${esc(t)}"><span class="ab-ic"><i class="bi ${ic}"></i></span><b>${esc(t.replace('13º salário – ', '13º · '))}</b></button>`).join('')}</div>`,
      '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>');
  },
  editarRecebimento: id => abrirRecebimento(Number(id)),
  novaRecargaVale: () => { const b = contas().find(a => a.tipo === 'Benefício'); abrirSalario(null, { descricao: /alim/i.test(b?.nome || '') ? 'Vale-alimentação' : 'Vale-refeição', fonte: '', valor: '', bruto: null, holerite: null, conta_id: b?.id, categoria_id: catId('Benefícios (VR/VA)'), dia: 1, dia_util: 0 }); },
  novoCartaoBeneficio: () => { fecharJanela(); setTimeout(() => abrirConta(null, { tipo: 'Benefício' }), modalAberto() ? 350 : 0); },
  novaContaDeSalario: () => { const ab = modalAberto(); fecharJanela(); setTimeout(() => abrirConta(null), ab ? 350 : 0); },
  importar: () => abrirImportacao(null, null),
  importarFatura: () => abrirImportacao('cartao:' + V.cartao, V.fatura),
  desfazerImportacao: id => desfazerImportacao(Number(id)),
  editarConta: id => abrirConta(Number(id)),
  addCategoria: async () => {
    const nome = $('#novaCat').value.trim(); if (!nome) return;
    if (DB.valor('SELECT COUNT(*) FROM categorias WHERE lower(nome)=lower(?)', [nome])) return aviso('Essa categoria já existe.');
    await DB.transacao(() => DB.exec('INSERT INTO categorias(nome,tipo) VALUES (?,?)', [nome, $('#tipoCat').value])); render();
  },
  excluirCategoria: async id => { await DB.transacao(() => DB.exec('DELETE FROM categorias WHERE id=?', [Number(id)])); render(); },
  exportarBanco: async () => { baixar(`financas-${HOJE}.sqlite`, DB.exportar(), 'application/x-sqlite3'); await DB.backupCriar('baixado'); await DB.transacao(() => setCfg('ultimo_backup', HOJE)); aviso('Cópia baixada e guardada na lista.'); render(); },
  backupAgora: async () => { await DB.backupCriar('manual'); await DB.transacao(() => setCfg('ultimo_backup', HOJE)); aviso('Cópia de segurança feita.'); render(); },
  backupRestaurar: async id => { if (!confirm('Voltar os dados para esta cópia? Antes, o aplicativo guarda uma cópia de como está agora.')) return; try { await DB.backupRestaurar(Number(id)); V.cartao = null; V.fatura = null; aviso('Cópia restaurada.'); render(); } catch (err) { aviso('Não foi possível restaurar: ' + err.message); } },
  backupBaixar: async id => { const b = await DB.backupBytes(Number(id)); if (b) baixar(`financas-copia-${id}.sqlite`, b, 'application/x-sqlite3'); },
  backupExcluir: async id => { if (!confirm('Excluir esta cópia da lista?')) return; await DB.backupExcluir(Number(id)); carregarBackups(); },
  exportarCsv,
  exemplo: carregarExemplo,
  zerar: async () => {
    const PALAVRA = 'DELETAR';
    const corpo = `<div class="alerta-apagar"><i class="bi bi-exclamation-triangle-fill"></i><div>Apaga <b>todas</b> as contas, cartões, lançamentos, bens e cadastros deste aparelho. Uma cópia automática fica em <b>Últimas cópias de segurança</b>.</div></div>
      <label class="form-label mt-3">Para confirmar, digite <b class="palavra-apagar">${PALAVRA}</b></label>
      <input class="form-control text-uppercase" name="palavra" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${PALAVRA}">
      <div class="text-danger small mt-2" id="erro"></div>`;
    const rodape = `<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button><button type="submit" class="btn btn-danger fw-semibold" id="btnApagarTudo" disabled><i class="bi bi-trash me-1"></i>Apagar tudo</button>`;
    abrirJanela('Apagar todos os dados', corpo, rodape, f => {
      const at = () => { $('#btnApagarTudo').disabled = f.palavra.value.trim().toUpperCase() !== PALAVRA; };
      f.palavra.addEventListener('input', at); setTimeout(() => f.palavra.focus(), 300);
    }, async f => {
      if (f.palavra.value.trim().toUpperCase() !== PALAVRA) { $('#erro').textContent = `Digite ${PALAVRA} para confirmar.`; return false; }
      await DB.zerar(); V.cartao = null; V.fatura = null; aviso('Dados apagados.');
    });
  },
  instalar: async () => { if (!eventoInstalar) return; eventoInstalar.prompt(); await eventoInstalar.userChoice; eventoInstalar = null; render(); }
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-acao]');
  if (!el || !el.dataset.acao) return;
  if (el.tagName === 'A' || (el.tagName === 'BUTTON' && el.type === 'submit' && el.closest('form'))) e.preventDefault();
  const fn = ACOES[el.dataset.acao];
  if (fn) fn(el.dataset.id, el, e);
});
document.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('mascara')) aplicarMascara(e.target); }, true);
document.addEventListener('focusout', e => {
  const el = e.target;
  if (!el.classList || !el.classList.contains('mascara') || el.dataset.m !== 'int' || el.value === '') return;
  let n = parseInt(el.value, 10);
  if (el.dataset.min != null) n = Math.max(Number(el.dataset.min), n);
  if (el.dataset.max != null) n = Math.min(Number(el.dataset.max), n);
  if (String(n) !== el.value) { el.value = String(n); el.dispatchEvent(new Event('input', { bubbles: true })); }
}, true);
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.cc[data-acao]')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('input', e => {
  if (e.target.id === 'busca') {
    V.busca = e.target.value; const pos = e.target.selectionStart; render();
    const b = $('#busca'); b.focus(); try { b.setSelectionRange(pos, pos); } catch (x) { /* ignora */ }
  }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'gPessoa') { V.gPessoa = t.value; render(); return; }
  if (t.id === 'gLiq') { V.gLiq = t.checked; render(); return; }
  if (t.dataset && t.dataset.cfg) { await DB.transacao(() => setCfg(t.dataset.cfg, t.type === 'checkbox' ? (t.checked ? '1' : '0') : t.value)); atualizarSino(); aviso('Configuração salva.'); return; }
  if (t.id === 'chkPrivado') { ACOES.privacidade(); return; }
  if (t.dataset && t.dataset.forma) {
    if (!t.checked && DB.valor('SELECT COUNT(*) FROM formas_pagamento WHERE ativo<>0 AND codigo<>?', [t.dataset.forma]) === 0) { t.checked = true; return aviso('Deixe pelo menos uma forma de pagamento ligada.'); }
    await DB.transacao(() => DB.exec('UPDATE formas_pagamento SET ativo=? WHERE codigo=?', [t.checked ? 1 : 0, t.dataset.forma])); aviso(t.checked ? 'Forma ligada.' : 'Forma desligada (está em Arquivados).'); return;
  }
  if (t.dataset && t.dataset.logo && t.files && t.files[0]) {
    try { const url = await lerImagemLogo(t.files[0]); await DB.transacao(() => DB.exec('INSERT OR REPLACE INTO config(chave, valor) VALUES (?,?)', [chaveLogo(t.dataset.logo, t.dataset.nome), url])); LOGOS = null; aviso('Logo salvo.'); render(); }
    catch (err) { aviso(err.message); }
    return;
  }
  if (e.target.id !== 'arquivoBanco' || !e.target.files[0]) return;
  if (!confirm('Restaurar esta cópia? Os dados atuais deste aparelho serão substituídos.')) { e.target.value = ''; return; }
  try { await DB.backupCriar('antes de restaurar'); await DB.importar(await e.target.files[0].arrayBuffer()); V.cartao = null; V.fatura = null; aviso('Cópia restaurada.'); render(); }
  catch (err) { aviso('Não foi possível restaurar: ' + err.message); }
});

/* ---------- início ---------- */
/* tela de abertura: mostra o progresso real e some com suavidade (mínimo ~1,4 s para não piscar) */
const ABERTURA_T0 = Date.now();
const passoAbertura = (pct, txt) => { const b = document.getElementById('abBarra'), t = document.getElementById('abStatus'); if (b) b.style.width = pct + '%'; if (t && txt) t.textContent = txt; };
function fecharAbertura() {
  const el = document.getElementById('abertura'); if (!el) return;
  passoAbertura(100, 'Pronto!');
  setTimeout(() => { el.classList.add('saindo'); setTimeout(() => el.remove(), 600); }, Math.max(350, 1400 - (Date.now() - ABERTURA_T0)));
}
passoAbertura(15, 'Abrindo o banco de dados…');
DB.iniciar().then(async () => {
  passoAbertura(55, 'Conferindo salário e gastos fixos…');
  const n = await processarAssinaturas();
  passoAbertura(80, 'Guardando a cópia de segurança do dia…');
  await DB.backupDiario();
  passoAbertura(95, 'Montando o painel…');
  render(); if (typeof iniciarAcesso === 'function') iniciarAcesso(); fecharAbertura();
  setInterval(() => DB.backupDiario(), 60 * 60 * 1000); // aplicativo aberto por dias: continua fazendo o backup automático diário
  if (n) aviso(n + ' cobrança(s) de assinaturas lançada(s).');
}).catch(err => {
  fecharAbertura();
  console.error(err);
  $('#conteudo').innerHTML = `<div class="painel vazio"><i class="bi bi-exclamation-octagon text-danger"></i><h2 class="h5">Não foi possível abrir o banco de dados</h2>
    <p class="mb-1">${esc(err.message)}</p><p class="mini">Tente abrir no Google Chrome, Edge ou Firefox atualizados.</p></div>`;
});
// só a versão PWA (pasta com manifest e sw.js) usa o service worker; o arquivo único não precisa dele
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && document.querySelector('link[rel=manifest]')) {
  navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker não registrado:', err));
}
// o módulo de acesso (js/acesso.js) usa estas peças do aplicativo
window.MF = { ACOES, excluirLancamentoBD, esc, aviso, abrirJanela, fecharJanela, botoesPadrao, cfg, setCfg, V, render, titular, $, HOJE, rotData, baixar };
})();
