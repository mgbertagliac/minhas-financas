/* ============================================================
   Camada de banco de dados — SQLite (sql.js / WebAssembly)
   O arquivo .sqlite inteiro fica salvo no IndexedDB do aparelho.
   ============================================================ */
const DB = (() => {
  const IDB_NOME = 'minhas-financas', IDB_STORE = 'arquivos', IDB_CHAVE = 'financas.sqlite';
  const VERSAO_SCHEMA = 15;
  let SQL = null, db = null;

  const SCHEMA = `
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS config (
    chave TEXT PRIMARY KEY,
    valor TEXT
  );

  CREATE TABLE IF NOT EXISTS contas (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    nome          TEXT NOT NULL,
    tipo          TEXT NOT NULL DEFAULT 'Conta corrente',
    saldo_inicial REAL NOT NULL DEFAULT 0,
    ativo         INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS cartoes (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    nome           TEXT NOT NULL,
    bandeira       TEXT,
    final4         TEXT,               -- somente os 4 últimos dígitos
    limite         REAL NOT NULL DEFAULT 0,
    dia_fechamento INTEGER NOT NULL,
    dia_vencimento INTEGER NOT NULL,
    cor            TEXT DEFAULT '#1f3a93',
    ativo          INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS categorias (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL UNIQUE,
    tipo TEXT NOT NULL DEFAULT 'D'      -- D = despesa, R = receita, A = ambos
  );

  CREATE TABLE IF NOT EXISTS formas_pagamento (
    codigo      TEXT PRIMARY KEY,
    nome        TEXT NOT NULL,
    origem      TEXT NOT NULL,          -- conta | cartao
    parcelavel  INTEGER NOT NULL DEFAULT 0
  );

  -- Compra/receita como foi informada
  CREATE TABLE IF NOT EXISTS lancamentos (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo             TEXT NOT NULL,     -- D | R
    descricao        TEXT NOT NULL,
    valor            REAL NOT NULL,     -- valor à vista informado
    data             TEXT NOT NULL,     -- AAAA-MM-DD
    categoria_id     INTEGER REFERENCES categorias(id),
    forma            TEXT NOT NULL REFERENCES formas_pagamento(codigo),
    conta_id         INTEGER REFERENCES contas(id),
    cartao_id        INTEGER REFERENCES cartoes(id),
    parcelas         INTEGER NOT NULL DEFAULT 1,
    juros_mes        REAL NOT NULL DEFAULT 0,   -- % ao mês
    primeira_parcela TEXT,              -- Pix parcelado: data da 1ª parcela
    observacao       TEXT,
    criado_em        TEXT DEFAULT (datetime('now','localtime'))
  );

  -- Renegociação de fatura (parcelamento) ou envio do saldo ao rotativo
  CREATE TABLE IF NOT EXISTS renegociacoes (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo          TEXT NOT NULL,        -- parcelamento | rotativo
    cartao_id     INTEGER NOT NULL REFERENCES cartoes(id),
    fatura        TEXT NOT NULL,        -- AAAA-MM da fatura renegociada
    saldo         REAL NOT NULL,        -- saldo em aberto renegociado
    entrada       REAL NOT NULL DEFAULT 0,
    encargos      REAL NOT NULL DEFAULT 0,  -- IOF / tarifas somados ao financiado
    parcelas      INTEGER NOT NULL DEFAULT 1,
    juros_mes     REAL NOT NULL DEFAULT 0,
    valor_parcela REAL NOT NULL DEFAULT 0,
    destino       TEXT NOT NULL DEFAULT 'cartao',  -- cartao (próximas faturas) | conta (boleto/débito)
    conta_id      INTEGER REFERENCES contas(id),
    primeira      TEXT NOT NULL,        -- AAAA-MM (fatura) ou AAAA-MM-DD (conta)
    data          TEXT NOT NULL,
    observacao    TEXT
  );

  -- Cada parcela/movimento efetivo (o que cai na fatura ou na conta)
  CREATE TABLE IF NOT EXISTS parcelas (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    lancamento_id    INTEGER REFERENCES lancamentos(id) ON DELETE CASCADE,
    renegociacao_id  INTEGER REFERENCES renegociacoes(id) ON DELETE CASCADE,
    tipo             TEXT NOT NULL,     -- D | R
    descricao        TEXT NOT NULL,
    numero           INTEGER NOT NULL DEFAULT 1,
    total_parcelas   INTEGER NOT NULL DEFAULT 1,
    valor            REAL NOT NULL,
    categoria_id     INTEGER REFERENCES categorias(id),
    origem           TEXT NOT NULL,     -- conta | cartao
    conta_id         INTEGER REFERENCES contas(id),
    cartao_id        INTEGER REFERENCES cartoes(id),
    fatura           TEXT,              -- AAAA-MM (quando origem = cartao)
    data             TEXT NOT NULL      -- data do movimento (conta) ou da compra (cartão)
  );
  CREATE INDEX IF NOT EXISTS ix_parc_fatura ON parcelas(cartao_id, fatura);
  CREATE INDEX IF NOT EXISTS ix_parc_data   ON parcelas(origem, data);

  CREATE TABLE IF NOT EXISTS pagamentos_fatura (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    cartao_id       INTEGER NOT NULL REFERENCES cartoes(id),
    fatura          TEXT NOT NULL,
    valor           REAL NOT NULL,
    data            TEXT NOT NULL,
    conta_id        INTEGER REFERENCES contas(id),
    tipo            TEXT NOT NULL DEFAULT 'pagamento',  -- pagamento | renegociacao | rotativo
    renegociacao_id INTEGER REFERENCES renegociacoes(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS ix_pag_fatura ON pagamentos_fatura(cartao_id, fatura);

  -- Assinaturas e contas fixas (lançadas automaticamente todo mês)
  CREATE TABLE IF NOT EXISTS assinaturas (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    descricao    TEXT NOT NULL,
    valor        REAL NOT NULL,          -- valor em R$ (sem IOF/taxas)
    moeda        TEXT,                   -- NULL = real; USD, EUR...
    valor_moeda  REAL,
    cotacao      REAL,
    iof_pct      REAL NOT NULL DEFAULT 0,
    taxa_fixa    REAL NOT NULL DEFAULT 0,
    forma        TEXT NOT NULL DEFAULT 'credito',
    cartao_id    INTEGER REFERENCES cartoes(id),
    conta_id     INTEGER REFERENCES contas(id),
    dia          INTEGER NOT NULL DEFAULT 1,
    categoria_id INTEGER REFERENCES categorias(id),
    inicio       TEXT NOT NULL,          -- AAAA-MM
    fim          TEXT,                   -- AAAA-MM (opcional)
    ativo        INTEGER NOT NULL DEFAULT 1
  );
  -- Ajuste de saldo: acerta o saldo da conta com o do banco sem virar receita/despesa
  CREATE TABLE IF NOT EXISTS ajustes_saldo (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    conta_id   INTEGER NOT NULL,
    data       TEXT NOT NULL,
    valor      REAL NOT NULL,          -- + aumenta / − diminui o saldo
    saldo_banco REAL,                  -- saldo informado na hora do ajuste
    observacao TEXT
  );
  CREATE TABLE IF NOT EXISTS assinatura_meses (
    assinatura_id INTEGER NOT NULL,
    competencia   TEXT NOT NULL,         -- AAAA-MM já lançado
    PRIMARY KEY (assinatura_id, competencia)
  );

  -- Patrimônio: veículos, imóveis e outros bens
  CREATE TABLE IF NOT EXISTS bens (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo          TEXT NOT NULL DEFAULT 'veiculo',   -- veiculo | imovel | outro
    subtipo       TEXT,                              -- Moto, Carro, Casa, Apartamento...
    nome          TEXT NOT NULL,                     -- ex.: PCX
    marca         TEXT,
    modelo        TEXT,
    ano           TEXT,
    placa         TEXT,
    combustivel   TEXT,
    valor_compra  REAL,
    data_compra   TEXT,
    valor_atual   REAL,
    km_inicial    INTEGER,
    observacao    TEXT,
    ativo         INTEGER NOT NULL DEFAULT 1
  );
  -- Serviços e peças que detalham um gasto (ex.: revisão = óleo + filtro + mão de obra)
  CREATE TABLE IF NOT EXISTS itens_servico (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    lancamento_id INTEGER NOT NULL REFERENCES lancamentos(id) ON DELETE CASCADE,
    descricao     TEXT NOT NULL,
    valor         REAL NOT NULL DEFAULT 0
  );

  -- Reembolsos: gasto pago por mim que alguém vai devolver (ex.: Wellhub pago no meu cartão, reembolsado pelo meu pai)
  CREATE TABLE IF NOT EXISTS reembolsos (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    lancamento_id   INTEGER REFERENCES lancamentos(id),   -- gasto original
    pessoa          TEXT NOT NULL,                        -- quem reembolsa
    valor           REAL NOT NULL,
    status          TEXT NOT NULL DEFAULT 'pendente',     -- pendente | recebido
    data_recebido   TEXT,
    conta_id        INTEGER REFERENCES contas(id),        -- onde o dinheiro entrou
    receita_id      INTEGER REFERENCES lancamentos(id),   -- lançamento de receita criado ao receber
    observacao      TEXT
  );
  CREATE INDEX IF NOT EXISTS ix_reemb_lanc ON reembolsos(lancamento_id);

  -- Lembretes de manutenção do bem (ex.: troca de óleo a cada 1.000 km ou 6 meses)
  CREATE TABLE IF NOT EXISTS lembretes_bem (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    bem_id          INTEGER NOT NULL REFERENCES bens(id) ON DELETE CASCADE,
    tipo_gasto      TEXT NOT NULL,          -- Troca de óleo, Revisão, Pneu...
    intervalo_km    INTEGER,
    intervalo_meses INTEGER,
    ativo           INTEGER NOT NULL DEFAULT 1
  );
  -- Leituras de quilometragem sem gasto (ex.: atualizar o km do mês)
  CREATE TABLE IF NOT EXISTS km_registros (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    bem_id  INTEGER NOT NULL REFERENCES bens(id) ON DELETE CASCADE,
    data    TEXT NOT NULL,
    km      INTEGER NOT NULL
  );
  -- Pessoas para quem você paga coisas (Pai, Mãe...)
  CREATE TABLE IF NOT EXISTS pessoas (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    nome      TEXT NOT NULL UNIQUE,
    relacao   TEXT,
    reembolsa INTEGER NOT NULL DEFAULT 1,   -- 1 = costuma me reembolsar
    ativo     INTEGER NOT NULL DEFAULT 1
  );
  -- Notificações já lidas / dispensadas
  CREATE TABLE IF NOT EXISTS notificacoes_lidas (
    chave TEXT PRIMARY KEY,
    data  TEXT DEFAULT (datetime('now','localtime'))
  );

  -- Recebimentos do trabalho: salário, horas extras, comissões, 13º, férias, adiantamentos...
  CREATE TABLE IF NOT EXISTS recebimentos (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo          TEXT NOT NULL,          -- Salário, Hora extra, Comissão, 13º – 1ª parcela, Férias, Adiantamento...
    fonte         TEXT,                   -- empresa
    competencia   TEXT NOT NULL,          -- AAAA-MM a que se refere
    data          TEXT NOT NULL,          -- dia em que caiu
    bruto         REAL NOT NULL DEFAULT 0,
    inss          REAL NOT NULL DEFAULT 0,
    irrf          REAL NOT NULL DEFAULT 0,
    outros_desc   REAL NOT NULL DEFAULT 0,
    liquido       REAL NOT NULL DEFAULT 0,
    horas         REAL,                   -- horas extras
    valor_hora    REAL,
    adicional_pct REAL,                   -- 50, 100...
    conta_id      INTEGER REFERENCES contas(id),
    lancamento_id INTEGER REFERENCES lancamentos(id),
    assinatura_id INTEGER,                -- quando veio do salário fixo
    observacao    TEXT
  );
  CREATE INDEX IF NOT EXISTS ix_receb_comp ON recebimentos(competencia);

  -- Empresas onde trabalho (salário e benefícios saem daqui)
  CREATE TABLE IF NOT EXISTS empresas (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    nome     TEXT NOT NULL,
    cnpj     TEXT,
    cargo    TEXT,
    jornada  INTEGER NOT NULL DEFAULT 220,   -- horas por mês (valor da hora = bruto ÷ jornada)
    vinculo  TEXT NOT NULL DEFAULT 'CLT',     -- CLT, Servidor público, Estágio, PJ, MEI, Autônomo
    imposto_pct REAL,                        -- PJ: impostos sobre a nota (%)
    ativo    INTEGER NOT NULL DEFAULT 1
  );

  -- Saúde: planos (saúde / odontológico) e atendimentos (consultas, exames, hospital, cirurgias...)
  CREATE TABLE IF NOT EXISTS planos_saude (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo           TEXT NOT NULL DEFAULT 'saude',   -- saude | odonto
    operadora      TEXT,
    nome_plano     TEXT,
    carteirinha    TEXT,
    acomodacao     TEXT,                            -- Enfermaria | Apartamento
    coparticipacao INTEGER NOT NULL DEFAULT 0,
    valor          REAL NOT NULL DEFAULT 0,         -- mensalidade
    dia            INTEGER NOT NULL DEFAULT 10,
    pagamento      TEXT NOT NULL DEFAULT 'conta',   -- conta | cartao | folha
    conta_id       INTEGER, cartao_id INTEGER, empresa_id INTEGER,
    para_quem      TEXT,
    observacao     TEXT,
    assinatura_id  INTEGER,
    ativo          INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS saude_eventos (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo          TEXT NOT NULL,                    -- Consulta, Exame, Hospital, Cirurgia, Procedimento, Dentista, Medicamento, Outro
    descricao     TEXT NOT NULL,
    prestador     TEXT,                             -- clínica, hospital, laboratório
    profissional  TEXT,                             -- médico / dentista
    data          TEXT NOT NULL,
    retorno       TEXT,                             -- data de retorno (opcional)
    cobertura     TEXT NOT NULL DEFAULT 'particular', -- particular | plano | copart
    plano_id      INTEGER,
    valor         REAL NOT NULL DEFAULT 0,
    para_quem     TEXT,
    observacao    TEXT,
    lancamento_id INTEGER
  );

  -- Arquivos importados (para poder desfazer)
  CREATE TABLE IF NOT EXISTS importacoes (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    arquivo   TEXT,
    destino   TEXT,
    data      TEXT DEFAULT (datetime('now','localtime')),
    qtd       INTEGER NOT NULL DEFAULT 0
  );
  `;

  const FORMAS = [
    ['debito', 'Débito', 'conta', 0],
    ['pix', 'Pix', 'conta', 0],
    ['dinheiro', 'Dinheiro', 'conta', 0],
    ['transferencia', 'Transferência / boleto', 'conta', 0],
    ['beneficio', 'Cartão benefício (VR/VA)', 'conta', 0],
    ['pix_parcelado', 'Pix parcelado', 'conta', 1],
    ['credito', 'Crédito à vista', 'cartao', 0],
    ['credito_parcelado', 'Crédito parcelado', 'cartao', 1],
    ['pix_credito', 'Pix no crédito', 'cartao', 1]
  ];
  const CATEGORIAS = [
    ['Alimentação', 'D'], ['Mercado', 'D'], ['Moradia', 'D'], ['Contas da casa', 'D'], ['Transporte', 'D'],
    ['Saúde', 'D'], ['Educação', 'D'], ['Lazer', 'D'], ['Compras', 'D'], ['Assinaturas', 'D'],
    ['Veículos', 'D'], ['Impostos e taxas', 'D'], ['Renegociação', 'D'], ['Juros e encargos', 'D'], ['Taxas e IOF', 'D'], ['Outros', 'A'],
    ['Plano de saúde', 'D'], ['Plano odontológico', 'D'], ['Consultas', 'D'], ['Exames', 'D'], ['Hospital', 'D'], ['Cirurgias', 'D'], ['Procedimentos', 'D'], ['Dentista', 'D'], ['Farmácia', 'D'],
    ['Salário', 'R'], ['Aluguel recebido', 'R'], ['Benefícios (VR/VA)', 'R'], ['Adiantamento / vale', 'R'], ['13º salário e férias', 'R'], ['Horas extras e comissões', 'R'], ['Renda extra', 'R'], ['Reembolso', 'R']
  ];
  // categorias que faltavam (entram uma vez só: se você excluir, não voltam)
  const CATEGORIAS_2 = [
    ['Combustível', 'D'], ['Celular e internet', 'D'], ['Vestuário', 'D'], ['Beleza e cuidados', 'D'], ['Academia e esportes', 'D'], ['Pets', 'D'],
    ['Viagens', 'D'], ['Presentes e doações', 'D'], ['Filhos', 'D'], ['Casa e manutenção', 'D'], ['Empréstimos e financiamentos', 'D'], ['Seguros', 'D'],
    ['Investimentos', 'A'],
    ['PLR e bônus', 'R'], ['Faturamento MEI / PJ', 'R'], ['Rendimentos', 'R'], ['Restituição de IR', 'R'], ['Venda de bens', 'R'], ['Pensão', 'R'],
    ['Presentes recebidos', 'R'], ['Cashback e prêmios', 'R'], ['FGTS e seguro-desemprego', 'R']
  ];

  /* ---------- IndexedDB: guarda o arquivo .sqlite ---------- */
  function idb() {
    return new Promise((ok, erro) => {
      const r = indexedDB.open(IDB_NOME, 2);
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains(IDB_STORE)) r.result.createObjectStore(IDB_STORE);
        if (!r.result.objectStoreNames.contains('backups')) r.result.createObjectStore('backups', { keyPath: 'id', autoIncrement: true });   // cópias guardadas no aparelho
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => erro(r.error);
    });
  }
  async function idbGet() {
    const b = await idb();
    return new Promise((ok, erro) => {
      const t = b.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(IDB_CHAVE);
      t.onsuccess = () => ok(t.result || null);
      t.onerror = () => erro(t.error);
    });
  }
  async function idbPut(bytes) {
    const b = await idb();
    return new Promise((ok, erro) => {
      const tx = b.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(bytes, IDB_CHAVE);
      tx.oncomplete = () => ok();
      tx.onerror = () => erro(tx.error);
    });
  }

  /* ---------- últimos backups (cópias do banco guardadas no próprio aparelho) ---------- */
  const MAX_BACKUPS = 10;
  async function bkStore(modo) { const b = await idb(); return b.transaction('backups', modo).objectStore('backups'); }
  const req = r => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
  const resumoAtual = () => { const v = q => db.exec(q)[0]?.values[0][0] || 0; return { contas: v('SELECT COUNT(*) FROM contas'), cartoes: v('SELECT COUNT(*) FROM cartoes'), lancamentos: v('SELECT COUNT(*) FROM lancamentos') }; };
  async function backupsListar() {
    const todos_ = await req((await bkStore('readonly')).getAll());
    return todos_.map(({ bytes, ...x }) => x).sort((a, b) => b.id - a.id);
  }
  async function backupCriar(motivo = 'manual') {
    const bytes = exportar(), item = { data: new Date().toISOString(), motivo, tam: bytes.byteLength, ...resumoAtual(), bytes };
    await req((await bkStore('readwrite')).add(item));
    const lista = await backupsListar();
    for (const x of lista.slice(MAX_BACKUPS)) await req((await bkStore('readwrite')).delete(x.id));   // guarda só os últimos
    return item;
  }
  async function backupBytes(id) { const x = await req((await bkStore('readonly')).get(id)); return x ? x.bytes : null; }
  async function backupExcluir(id) { await req((await bkStore('readwrite')).delete(id)); }
  async function backupRestaurar(id) { const bytes = await backupBytes(id); if (!bytes) throw new Error('Backup não encontrado.'); await backupCriar('antes de restaurar'); await importar(bytes); }
  // um backup automático por dia, ao abrir o app
  async function backupDiario() {
    try { const l = await backupsListar(), d0 = new Date(), hoje = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`; // dia local (não UTC)
      if (!l.some(x => x.motivo === 'automático' && new Date(x.data).toLocaleDateString('sv-SE') === hoje) && resumoAtual().lancamentos > 0) await backupCriar('automático'); } catch (e) { /* sem espaço: ignora */ }
  }

  // acrescenta colunas novas em bancos criados por versões anteriores
  function migrar() {
    const cols = t => (db.exec(`PRAGMA table_info(${t})`)[0]?.values || []).map(v => v[1]);
    const add = (t, c, def) => { if (!cols(t).includes(c)) db.run(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`); };
    add('lancamentos', 'moeda', 'TEXT');
    add('lancamentos', 'valor_moeda', 'REAL');
    add('lancamentos', 'cotacao', 'REAL');
    add('lancamentos', 'iof_pct', 'REAL NOT NULL DEFAULT 0');
    add('lancamentos', 'taxa_fixa', 'REAL NOT NULL DEFAULT 0');
    add('lancamentos', 'assinatura_id', 'INTEGER');
    add('lancamentos', 'importacao_id', 'INTEGER');
    add('lancamentos', 'chave_importacao', 'TEXT');
    db.run('CREATE INDEX IF NOT EXISTS ix_lanc_chave ON lancamentos(chave_importacao)');
    add('contas', 'banco', 'TEXT');
    add('contas', 'benef_pagador', 'TEXT');                 // VR/VA: empresa | eu | outro
    add('contas', 'benef_empresa_id', 'INTEGER');
    add('contas', 'benef_pagador_nome', 'TEXT');
    add('lancamentos', 'bem_id', 'INTEGER');        // patrimônio relacionado
    add('lancamentos', 'tipo_gasto', 'TEXT');       // combustível, troca de óleo, revisão...
    add('lancamentos', 'km', 'INTEGER');            // hodômetro no dia
    add('lancamentos', 'litros', 'REAL');           // abastecimento
    add('assinaturas', 'periodo', "TEXT NOT NULL DEFAULT 'mensal'"); // mensal | anual
    add('assinaturas', 'mes', 'INTEGER');                            // anual: mês da 1ª cobrança (1-12)
    add('assinaturas', 'parcelas_ano', 'INTEGER NOT NULL DEFAULT 1'); // anual: em quantos meses seguidos é pago
    add('assinaturas', 'bem_id', 'INTEGER');                         // patrimônio relacionado (IPVA da moto, IPTU da casa...)
    add('assinaturas', 'tipo_gasto', 'TEXT');
    add('assinaturas', 'reemb_pessoa', 'TEXT');     // quem reembolsa esta assinatura todo mês
    add('assinaturas', 'reemb_valor', 'REAL');      // quanto reembolsa (vazio = tudo)
    add('lancamentos', 'para_quem', 'TEXT');        // de quem é o gasto (vazio = eu)
    add('assinaturas', 'para_quem', 'TEXT');
    add('lancamentos', 'comb_tipo', 'TEXT');        // abastecimento: gasolina, etanol, diesel, GNV
    add('lancamentos', 'tanque_cheio', 'INTEGER');  // 1 = completou o tanque (para o consumo médio)
    add('lancamentos', 'pneu_pos', 'TEXT');         // dianteiro, traseiro, todos...
    add('lancamentos', 'pneu_vida_km', 'INTEGER');  // vida útil estimada do pneu
    add('bens', 'uso', 'TEXT');                     // imóvel: moradia própria, alugado, moro de aluguel...
    add('bens', 'endereco', 'TEXT');
    add('bens', 'area_m2', 'REAL');
    add('bens', 'matricula', 'TEXT');               // matrícula e cartório de registro
    add('bens', 'inscricao_iptu', 'TEXT');
    add('bens', 'renavam', 'TEXT');
    add('bens', 'orcamento', 'REAL');               // obra: orçamento total
    add('bens', 'previsao', 'TEXT');                // obra: previsão de conclusão (AAAA-MM)
    add('bens', 'contrato_fim', 'TEXT');            // aluguel: fim do contrato (AAAA-MM-DD)
    add('bens', 'reajuste_mes', 'INTEGER');         // aluguel: mês do reajuste (1-12)
    add('bens', 'indice_reajuste', 'TEXT');         // IGP-M, IPCA...
    add('cartoes', 'banco', 'TEXT');                // banco emissor do cartão
    add('lancamentos', 'grupo_id', 'TEXT');         // partes de um mesmo pagamento dividido
    add('assinaturas', 'regra', 'TEXT');            // ipva_sp | lic_sp: data recalculada sozinha todo ano
    add('assinaturas', 'regra_param', 'TEXT');      // final da placa
    add('assinaturas', 'bruto', 'REAL');            // salário bruto
    add('assinaturas', 'holerite', 'TEXT');         // JSON: proventos e descontos fixos
    if (!cols('assinaturas').includes('bem_id')) db.run('ALTER TABLE assinaturas ADD COLUMN bem_id INTEGER');
    // nomes já usados em lançamentos/reembolsos viram pessoas cadastradas
    db.run(`INSERT OR IGNORE INTO pessoas(nome) SELECT DISTINCT p FROM (
      SELECT para_quem p FROM lancamentos UNION SELECT pessoa FROM reembolsos UNION SELECT para_quem FROM assinaturas UNION SELECT reemb_pessoa FROM assinaturas)
      WHERE p IS NOT NULL AND trim(p)<>'' AND lower(trim(p)) NOT IN ('eu','eu mesmo','eu mesma')`);
    add('assinaturas', 'tipo', "TEXT NOT NULL DEFAULT 'D'");   // D = gasto fixo/assinatura, R = salário/renda
    add('assinaturas', 'dia_util', 'INTEGER NOT NULL DEFAULT 0'); // 1 = "dia" é o N-ésimo dia útil
    add('assinaturas', 'fonte', 'TEXT');                          // empresa / fonte pagadora
    add('categorias', 'ativo', 'INTEGER NOT NULL DEFAULT 1');
    add('categorias', 'icone', 'TEXT');                          // ícone escolhido (vazio = automático)     // 0 = inativa (some das listas, histórico fica)
    add('formas_pagamento', 'ativo', 'INTEGER NOT NULL DEFAULT 1'); // 0 = forma escondida nos lançamentos
    // imóvel: aluguel (pago ou recebido) e financiamento
    add('bens', 'aluguel_valor', 'REAL');
    add('bens', 'aluguel_dia', 'INTEGER');
    add('bens', 'contraparte', 'TEXT');       // proprietário/imobiliária ou inquilino
    add('bens', 'fin_banco', 'TEXT');
    add('bens', 'fin_parcela', 'REAL');
    add('bens', 'fin_dia', 'INTEGER');
    add('bens', 'fin_total', 'INTEGER');
    add('bens', 'fin_pagas', 'INTEGER');
    add('bens', 'conta_id', 'INTEGER');
    add('bens', 'lancar_auto', 'INTEGER NOT NULL DEFAULT 1');
    add('assinaturas', 'empresa_id', 'INTEGER');
    add('assinaturas', 'arquivo_ref', 'TEXT');
    // lançado sozinho (salário, benefício, fixo em conta) só mexe no saldo depois de você confirmar
    add('lancamentos', 'pendente', 'INTEGER NOT NULL DEFAULT 0');
    add('parcelas', 'pendente', 'INTEGER NOT NULL DEFAULT 0');
    add('lancamentos', 'de_quem', 'TEXT');
    add('lancamentos', 'fixo_ref', 'TEXT');   // competência + dados do fixo quando foi lançado (para atualizar o que está a confirmar)   // receita a receber: quem vai pagar
    if (!db.exec("SELECT 1 FROM config WHERE chave='mig.pendentes'")[0]) {
      db.run("INSERT OR REPLACE INTO config(chave, valor) VALUES ('mig.pendentes', '1')");
      // o que foi lançado sozinho neste mês e ainda não passou pela sua confirmação volta a ficar "a confirmar"
      db.run(`UPDATE lancamentos SET pendente=1 WHERE assinatura_id IS NOT NULL AND forma NOT IN ('credito','credito_parcelado','pix_credito') AND substr(data,1,7)=strftime('%Y-%m','now','localtime')`);
      db.run('UPDATE parcelas SET pendente=1 WHERE lancamento_id IN (SELECT id FROM lancamentos WHERE pendente=1)');
    }
    if (!db.exec("SELECT 1 FROM config WHERE chave='mig.mlivre'")[0]) {
      db.run("INSERT OR REPLACE INTO config(chave, valor) VALUES ('mig.mlivre', '1')");
      // compras do Mercado Livre importadas antes caíram em "Mercado": passam para "Compras"
      const id = n => { const r = db.exec('SELECT id FROM categorias WHERE nome=?', [n])[0]; return r ? r.values[0][0] : null; }, de = id('Mercado'), para = id('Compras');
      if (de && para) {
        const cond = "categoria_id=" + de + " AND (lower(descricao) LIKE '%mercado livre%' OR lower(descricao) LIKE '%mercadolivre%' OR lower(descricao) LIKE '%mercado pago%' OR lower(descricao) LIKE '%mercadopago%')";
        db.run('UPDATE parcelas SET categoria_id=' + para + ' WHERE ' + cond); db.run('UPDATE lancamentos SET categoria_id=' + para + ' WHERE ' + cond);
      }
    }
    add('planos_saude', 'pagador', "TEXT NOT NULL DEFAULT 'eu'");   // eu | empresa | outro
    add('planos_saude', 'pagador_nome', 'TEXT');                     // quem paga, quando é outra pessoa
    add('planos_saude', 'minha_parte', 'REAL');                      // plano pela empresa: quanto eu pago (0 = empresa paga tudo)   // fixo pausado porque a conta/cartão/bem/empresa foi arquivado (volta ao reativar)
    add('empresas', 'vinculo', "TEXT NOT NULL DEFAULT 'CLT'");
    add('empresas', 'imposto_pct', 'REAL');   // salário/benefício que vem de uma empresa cadastrada
    // versões antigas: cada "fonte" de salário vira uma empresa cadastrada
    if (!db.exec("SELECT 1 FROM config WHERE chave='mig.benefpag'")[0]) { // liga cartões VR/VA já existentes à empresa que faz a recarga
      db.run("INSERT OR REPLACE INTO config(chave, valor) VALUES ('mig.benefpag', '1')");
      db.run("UPDATE contas SET benef_pagador='empresa', benef_empresa_id=(SELECT empresa_id FROM assinaturas a WHERE a.conta_id=contas.id AND a.tipo='R' AND a.empresa_id IS NOT NULL LIMIT 1) WHERE tipo='Benefício' AND benef_pagador IS NULL AND EXISTS (SELECT 1 FROM assinaturas a WHERE a.conta_id=contas.id AND a.tipo='R' AND a.empresa_id IS NOT NULL)");
    }
    if (!db.exec("SELECT 1 FROM config WHERE chave='mig.cats2'")[0]) {
      db.run("INSERT OR REPLACE INTO config(chave, valor) VALUES ('mig.cats2', '1')");
      CATEGORIAS_2.forEach(x => db.run('INSERT OR IGNORE INTO categorias(nome,tipo) VALUES (?,?)', x));
    }
    if (!db.exec("SELECT 1 FROM config WHERE chave='mig.empresas'")[0]) {
      db.run("INSERT OR REPLACE INTO config(chave, valor) VALUES ('mig.empresas', '1')");
      db.run(`INSERT INTO empresas(nome) SELECT DISTINCT trim(fonte) FROM assinaturas WHERE tipo='R' AND fonte IS NOT NULL AND trim(fonte)<>'' AND empresa_id IS NULL AND (forma IS NULL OR forma<>'beneficio')`);
      db.run(`UPDATE assinaturas SET empresa_id=(SELECT e.id FROM empresas e WHERE e.nome=trim(assinaturas.fonte)) WHERE tipo='R' AND empresa_id IS NULL AND fonte IS NOT NULL`);
      if (db.exec('SELECT COUNT(*) FROM empresas')[0].values[0][0] === 1) db.run(`UPDATE assinaturas SET empresa_id=(SELECT id FROM empresas) WHERE tipo='R' AND forma='beneficio' AND empresa_id IS NULL`);
    }
  }

  function popular() {
    migrar();
    const st = db.prepare('INSERT OR IGNORE INTO formas_pagamento(codigo,nome,origem,parcelavel) VALUES (?,?,?,?)');
    FORMAS.forEach(f => st.run(f)); st.free();
    const c = db.prepare('INSERT OR IGNORE INTO categorias(nome,tipo) VALUES (?,?)');
    CATEGORIAS.forEach(x => c.run(x)); c.free();
    db.run("INSERT OR REPLACE INTO config(chave,valor) VALUES ('versao_schema', ?)", [String(VERSAO_SCHEMA)]);
  }

  async function iniciar() {
    const b64 = window.SQL_WASM_B64;   // versão em arquivo único: o SQLite vem embutido
    SQL = await initSqlJs(b64 ? { wasmBinary: Uint8Array.from(atob(b64), c => c.charCodeAt(0)) } : { locateFile: f => 'vendor/' + f });
    const salvo = await idbGet();
    db = salvo ? new SQL.Database(new Uint8Array(salvo)) : new SQL.Database();
    db.exec(SCHEMA);
    popular();
    if (!salvo) await salvar();
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { /* opcional */ }
  }

  /* ---------- consultas ---------- */
  function todos(sql, p = []) {
    const st = db.prepare(sql); st.bind(p);
    const out = [];
    while (st.step()) out.push(st.getAsObject());
    st.free();
    return out;
  }
  const um = (sql, p = []) => todos(sql, p)[0] || null;
  const valor = (sql, p = []) => { const r = um(sql, p); return r ? Object.values(r)[0] : null; };
  function exec(sql, p = []) { db.run(sql, p); return valor('SELECT last_insert_rowid() AS id'); }

  let fila = Promise.resolve();
  function salvar() {
    // grava o arquivo inteiro no IndexedDB (em fila, uma gravação por vez)
    fila = fila.then(async () => {
      const bytes = db.export();
      db.run('PRAGMA foreign_keys = ON');   // export() reabre o banco
      await idbPut(bytes);
    });
    return fila;
  }

  async function transacao(fn) {
    db.run('BEGIN');
    try { const r = fn(); db.run('COMMIT'); await salvar(); return r; }
    catch (e) { db.run('ROLLBACK'); throw e; }
  }

  const exportar = () => { const b = db.export(); db.run('PRAGMA foreign_keys = ON'); return b; };

  async function importar(bytes) {
    const novo = new SQL.Database(new Uint8Array(bytes));
    const tabs = novo.exec("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('contas','cartoes','lancamentos','parcelas')");
    if (!tabs.length || tabs[0].values.length < 4) { novo.close(); throw new Error('O arquivo não é um banco deste aplicativo.'); }
    db.close(); db = novo; db.exec(SCHEMA); popular(); await salvar();
  }

  async function zerar() { try { await backupCriar('antes de apagar tudo'); } catch (e) { /* ignora */ } db.close(); db = new SQL.Database(); db.exec(SCHEMA); popular(); await salvar(); }

  return { iniciar, todos, um, valor, exec, salvar, transacao, exportar, importar, zerar, backupsListar, backupCriar, backupBytes, backupExcluir, backupRestaurar, backupDiario };
})();
