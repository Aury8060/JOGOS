import { initializeApp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import { getDatabase, ref, get, set, onValue, update, push, query, limitToLast, remove } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-database.js";

// ================= CONFIGURAÇÃO =================
const firebaseConfig = {
    apiKey: "AIzaSyBlig3r_GYe6QH4ZpVaYw13TtJSnETdx88",
    authDomain: "trick-house8060.firebaseapp.com",
    databaseURL: "https://trick-house8060-default-rtdb.firebaseio.com",
    projectId: "trick-house8060"
};
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// ================= ÁUDIO E FULLSCREEN =================
const sons = {
    click: new Audio("https://actions.google.com/sounds/v1/ui/button_click.ogg"),
    play: new Audio("https://actions.google.com/sounds/v1/cartoon/wood_plank_flicks.ogg"), 
    win: new Audio("https://actions.google.com/sounds/v1/cartoon/concussive_hit_gong.ogg"), 
    lose: new Audio("https://actions.google.com/sounds/v1/cartoon/slip.ogg"), 
    msg: new Audio("https://actions.google.com/sounds/v1/ui/message_notification_1.ogg") 
};
function tocar(som) { som.currentTime = 0; som.play().catch(()=>{}); }
document.addEventListener("click", (e) => { if(e.target.tagName === 'BUTTON') tocar(sons.click); });

function entrarTelaCheia() {
    const elem = document.documentElement;
    if (elem.requestFullscreen) elem.requestFullscreen().catch(()=>{});
}
function sairTelaCheia() {
    if (document.exitFullscreen && document.fullscreenElement) document.exitFullscreen().catch(()=>{});
}

// ================= ESTADO GLOBAL =================
let meuUsuario = localStorage.getItem("usuarioLogado") || "";
let jogoAtual = ""; 
let minhaSalaId = null;
let meuSimbolo = ""; 
let tetrisAnimationFrame = null; 

const containers = {
    auth: document.getElementById("auth-container"), lobby: document.getElementById("lobby-container"),
    velha: document.getElementById("velha-container"), dama: document.getElementById("dama-container"),
    forca: document.getElementById("forca-container"), resta1: document.getElementById("resta1-container"),
    tetris: document.getElementById("tetris-container")
};

function mudarTela(tela) {
    Object.values(containers).forEach(c => c.style.display = "none");
    containers[tela].style.display = "block";
    if(tela !== "tetris" && tetrisAnimationFrame) cancelAnimationFrame(tetrisAnimationFrame); 
}

function showMsg(txt) { document.getElementById("msg").textContent = txt; setTimeout(() => document.getElementById("msg").textContent = "", 3000); }

// ================= LOGIN, AUTH E ADMIN =================
document.getElementById("btn-register").addEventListener("click", async () => {
    const user = document.getElementById("username").value.trim().toLowerCase();
    const pass = document.getElementById("password").value.trim();
    if (!user || !pass) return showMsg("Preencha tudo!");
    if (user === "au.costa") return showMsg("O usuário au.costa é reservado ao ADM."); // Proteção

    const refUser = ref(db, `jogos_diversos/usuarios/${user}`);
    if ((await get(refUser)).exists()) return showMsg("Usuário já existe!");
    await set(refUser, { senha: pass }); logar(user);
});

document.getElementById("btn-login").addEventListener("click", async () => {
    const user = document.getElementById("username").value.trim().toLowerCase();
    const pass = document.getElementById("password").value.trim();
    if (!user || !pass) return showMsg("Preencha tudo!");
    
    // Bypass Especial para o Administrador "au.costa"
    if (user === "au.costa") {
        if (pass === "80605276") { logar(user); return; } 
        else { return showMsg("Senha de ADM incorreta!"); }
    }

    const snap = await get(ref(db, `jogos_diversos/usuarios/${user}`));
    if (snap.exists() && snap.val().senha === pass) logar(user); else showMsg("Acesso negado!");
});

function logar(user) {
    meuUsuario = user; localStorage.setItem("usuarioLogado", user);
    document.getElementById("user-display").textContent = user; 
    
    // Libera painel ADM
    document.getElementById("admin-panel").style.display = (user === "au.costa") ? "block" : "none";
    
    mudarTela("lobby"); iniciarChat();
}

document.getElementById("btn-logout").addEventListener("click", () => { meuUsuario = ""; localStorage.removeItem("usuarioLogado"); mudarTela("auth"); });
if (meuUsuario) logar(meuUsuario);

// ================= LÓGICA IMPORTAÇÃO ADM (.TXT) =================
document.getElementById("btn-import").addEventListener("click", () => {
    const cat = document.getElementById("admin-categoria").value.trim().toUpperCase();
    const fileInput = document.getElementById("admin-file");
    if (!cat || !fileInput.files.length) return showMsg("Defina a categoria e selecione o arquivo .txt");

    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = async (e) => {
        const text = e.target.result;
        // Limpa palavras: remove acentos, espaços vazios e joga pra Maiúsculo
        const palavras = text.split('\n')
            .map(p => p.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, "").toUpperCase())
            .filter(p => p.length > 0);

        if (palavras.length === 0) return showMsg("O arquivo está vazio!");

        // Salva na raiz do banco de dados (Jogos Diversos -> Forca Palavras)
        await set(ref(db, `jogos_diversos/forca_palavras/${cat}`), palavras);
        showMsg(`Sucesso! ${palavras.length} palavras salvas em ${cat}.`);
        document.getElementById("admin-categoria").value = "";
        fileInput.value = "";
    };
    reader.readAsText(file);
});

// ================= CHAT =================
function iniciarChat() {
    onValue(query(ref(db, 'jogos_diversos/chat_global'), limitToLast(30)), (snapshot) => {
        const chatBox = document.getElementById("chat-messages"); chatBox.innerHTML = ""; let nova = false;
        snapshot.forEach((child) => {
            const msg = child.val(); const div = document.createElement("div"); div.className = "chat-msg";
            const cor = msg.autor === meuUsuario ? "var(--neon-green)" : (msg.autor === "au.costa" ? "var(--neon-pink)" : "var(--neon-blue)");
            const tagAdm = msg.autor === "au.costa" ? "👑 " : "";
            div.innerHTML = `<span class="autor" style="color: ${cor};">${tagAdm}${msg.autor}:</span> ${msg.texto}`;
            chatBox.appendChild(div); if (msg.autor !== meuUsuario) nova = true;
        });
        chatBox.scrollTop = chatBox.scrollHeight; if (nova) tocar(sons.msg);
    });
}
document.getElementById("btn-send-msg").addEventListener("click", envMsg);
document.getElementById("chat-input").addEventListener("keypress", (e) => { if (e.key === "Enter") envMsg(); });
function envMsg() {
    const input = document.getElementById("chat-input"); if (!input.value.trim()) return;
    push(ref(db, 'jogos_diversos/chat_global'), { autor: meuUsuario, texto: input.value.trim() }); input.value = "";
}

// ================= MATCHMAKING =================
async function buscarSala(tipoJogo, dadosIniciais) {
    jogoAtual = tipoJogo; mudarTela(tipoJogo);
    document.getElementById(`status-${tipoJogo}`).textContent = "Procurando conexões...";
    const salasRef = ref(db, `jogos_diversos/salas_${tipoJogo}`);
    const snapshot = await get(salasRef); let salaId = null;

    if (snapshot.exists()) {
        for (const key in snapshot.val()) {
            if (snapshot.val()[key].status === "aguardando" && snapshot.val()[key].jogador1 !== meuUsuario) { salaId = key; break; }
        }
    }
    if (salaId) {
        minhaSalaId = salaId; meuSimbolo = (tipoJogo==="velha") ? "O" : (tipoJogo==="dama"? 2 : "P2");
        if(tipoJogo==="dama") document.getElementById("minha-cor-dama").innerHTML = "<span style='color:var(--neon-blue)'>Azul (2)</span>";
        await update(ref(db, `jogos_diversos/salas_${tipoJogo}/${minhaSalaId}`), { jogador2: meuUsuario, status: "jogando" });
    } else {
        const nova = push(salasRef); minhaSalaId = nova.key;
        meuSimbolo = (tipoJogo==="velha") ? "X" : (tipoJogo==="dama"? 1 : "P1");
        if(tipoJogo==="dama") document.getElementById("minha-cor-dama").innerHTML = "<span style='color:var(--neon-pink)'>Rosa (1)</span>";
        await set(nova, { jogador1: meuUsuario, jogador2: "", status: "aguardando", vez: meuUsuario, ...dadosIniciais });
    }
    if (tipoJogo === "velha") escutarVelha(); if (tipoJogo === "dama") escutarDama(); if (tipoJogo === "forca") escutarForca();
}

document.querySelectorAll(".btn-sair-jogo").forEach(btn => {
    btn.addEventListener("click", () => {
        sairTelaCheia(); // Sai do fullscreen
        if(minhaSalaId && jogoAtual) remove(ref(db, `jogos_diversos/salas_${jogoAtual}/${minhaSalaId}`));
        minhaSalaId = null; mudarTela("lobby");
    });
});

// ================= JOGO DA VELHA =================
document.getElementById("btn-play-velha").addEventListener("click", () => { entrarTelaCheia(); buscarSala("velha", { tabuleiro: ["","","","","","","","",""], vencedor: "" }); });

function escutarVelha() {
    onValue(ref(db, `jogos_diversos/salas_velha/${minhaSalaId}`), (snap) => {
        const dados = snap.val(); if (!dados) return mudarTela("lobby");
        const st = document.getElementById("status-velha"); const board = document.getElementById("board-velha");
        board.innerHTML = "";
        dados.tabuleiro.forEach((v, i) => {
            const c = document.createElement("div"); c.className = `cell-velha ${v ? v.toLowerCase() : ""}`; c.textContent = v;
            c.onclick = async () => {
                if (dados.status !== "jogando" || v !== "" || dados.vez !== meuUsuario) return;
                tocar(sons.play); dados.tabuleiro[i] = meuSimbolo;
                let win = null; const l = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
                for (let x of l) if (dados.tabuleiro[x[0]] && dados.tabuleiro[x[0]]===dados.tabuleiro[x[1]] && dados.tabuleiro[x[0]]===dados.tabuleiro[x[2]]) win = meuUsuario;
                if (!win && !dados.tabuleiro.includes("")) win = "empate";
                let att = { tabuleiro: dados.tabuleiro, vez: meuSimbolo==="X"?dados.jogador2:dados.jogador1 };
                if (win) { att.status="finalizado"; att.vencedor=win; } update(ref(db, `jogos_diversos/salas_velha/${minhaSalaId}`), att);
            };
            board.appendChild(c);
        });
        if(dados.status === "aguardando") st.textContent = `Aguardando...`;
        else if(dados.status === "jogando") st.textContent = dados.vez === meuUsuario ? "Sua vez!" : "Vez do oponente...";
        else if(dados.status === "finalizado") { st.textContent = dados.vencedor==="empate" ? "Deu Velha!" : (dados.vencedor===meuUsuario ? "🎉 VENCEU!" : "💀 PERDEU!"); if(dados.vencedor===meuUsuario) tocar(sons.win); }
    });
}

// ================= JOGO DE DAMAS =================
const startDama = [ 0,1,0,1,0,1,0,1, 1,0,1,0,1,0,1,0, 0,1,0,1,0,1,0,1, 0,0,0,0,0,0,0,0, 0,0,0,0,0,0,0,0, 2,0,2,0,2,0,2,0, 0,2,0,2,0,2,0,2, 2,0,2,0,2,0,2,0 ];
let pecaSelecionadaDama = null; let movimentosValidos = [];

document.getElementById("btn-play-dama").addEventListener("click", () => { entrarTelaCheia(); buscarSala("dama", { tabuleiro: startDama, vencedor: "" }); });

function escutarDama() {
    onValue(ref(db, `jogos_diversos/salas_dama/${minhaSalaId}`), (snapshot) => {
        const dados = snapshot.val(); if (!dados) return mudarTela("lobby");
        const st = document.getElementById("status-dama");
        pecaSelecionadaDama = null; desenharDama(dados.tabuleiro, dados.vez === meuUsuario && dados.status === "jogando");
        if (dados.status === "aguardando") st.textContent = "Esperando oponente na Arena...";
        else if (dados.status === "jogando") { st.textContent = dados.vez === meuUsuario ? "Sua vez!" : "Aguarde a jogada..."; st.style.color = dados.vez === meuUsuario ? "var(--neon-green)" : "var(--neon-pink)"; } 
        else if (dados.status === "finalizado") { if (dados.vencedor === meuUsuario) { st.textContent = "👑 VOCÊ VENCEU!"; tocar(sons.win); } else { st.textContent = "💀 VOCÊ PERDEU!"; tocar(sons.lose); } }
    });
}

function desenharDama(tabuleiro, minhaVez) {
    const b = document.getElementById("board-dama"); b.innerHTML = "";
    for (let i = 0; i < 64; i++) {
        const row = Math.floor(i / 8); const col = i % 8; const ehEscura = (row + col) % 2 !== 0;
        const c = document.createElement("div"); c.className = `cell-dama ${ehEscura ? 'dama-escura' : 'dama-clara'}`;
        if (movimentosValidos.find(m => m.to === i)) c.classList.add("highlight");
        if (ehEscura) {
            c.onclick = () => clicarCasaDama(i, tabuleiro, minhaVez);
            if (tabuleiro[i] !== 0) {
                const p = document.createElement("div"); const isRei = (tabuleiro[i] === 3 || tabuleiro[i] === 4);
                p.className = `peca p${(tabuleiro[i]===1||tabuleiro[i]===3)?1:2} ${isRei?'rei':''} ${pecaSelecionadaDama===i?'selecionada':''}`;
                c.appendChild(p);
            }
        }
        b.appendChild(c);
    }
}

async function clicarCasaDama(i, tab, minhaVez) {
    if (!minhaVez) return;
    const pVal = tab[i]; const souDono = (meuSimbolo === 1 && (pVal === 1 || pVal === 3)) || (meuSimbolo === 2 && (pVal === 2 || pVal === 4));
    if (souDono) { pecaSelecionadaDama = i; calcMov(i, tab); desenharDama(tab, true); tocar(sons.click); return; }
    if (pVal === 0 && pecaSelecionadaDama !== null) { const jog = movimentosValidos.find(m => m.to === i); if (jog) execJogada(jog, tab); }
}

function calcMov(f, tab) {
    movimentosValidos = []; const v = tab[f]; const r = Math.floor(f / 8), c = f % 8;
    let dy = v===1 ? [1] : (v===2 ? [-1] : [1, -1]);
    for (let y of dy) {
        for (let x of [-1, 1]) {
            let tr = r+y, tc = c+x;
            if (tr>=0 && tr<8 && tc>=0 && tc<8) {
                let ti = tr*8+tc;
                if (tab[ti]===0) movimentosValidos.push({from:f, to:ti, cap:null});
                else if (ehInimigo(tab[ti])) {
                    let jr=tr+y, jc=tc+x;
                    if (jr>=0 && jr<8 && jc>=0 && jc<8 && tab[jr*8+jc]===0) movimentosValidos.push({from:f, to:jr*8+jc, cap:ti});
                }
            }
        }
    }
}
function ehInimigo(v) { if(v===0) return false; return meuSimbolo===1 ? (v===2||v===4) : (v===1||v===3); }

async function execJogada(jog, tab) {
    const salaRef = ref(db, `jogos_diversos/salas_dama/${minhaSalaId}`); const dados = (await get(salaRef)).val();
    tocar(sons.play); let nt = [...tab]; let p = nt[jog.from]; nt[jog.from] = 0;
    const tr = Math.floor(jog.to/8); if(p===1 && tr===7) p=3; if(p===2 && tr===0) p=4;
    nt[jog.to] = p; if(jog.cap!==null) nt[jog.cap]=0;
    const prox = meuSimbolo === 1 ? dados.jogador2 : dados.jogador1;
    const ini1 = meuSimbolo===1?2:1, ini2 = meuSimbolo===1?4:3;
    const numIni = nt.filter(x => x===ini1 || x===ini2).length;
    let att = {tabuleiro:nt, vez:prox}; if(numIni===0) {att.status="finalizado"; att.vencedor=meuUsuario;}
    movimentosValidos=[]; pecaSelecionadaDama=null; await update(salaRef, att);
}

// ================= FORCA CO-OP (BANCO DE DADOS ADM) =================
document.getElementById("btn-play-forca").addEventListener("click", async () => {
    entrarTelaCheia();
    document.getElementById("status-forca").textContent = "Analisando dados...";
    
    const snap = await get(ref(db, 'jogos_diversos/forca_palavras'));
    let categoria = "TRAP"; let palavra = "BATIDA"; 
    
    if (snap.exists()) {
        const dbPalavras = snap.val();
        const categoriasArray = Object.keys(dbPalavras);
        // Sorteia uma categoria aleatória
        categoria = categoriasArray[Math.floor(Math.random() * categoriasArray.length)];
        const lista = dbPalavras[categoria];
        // Sorteia uma palavra aleatória dessa categoria
        palavra = lista[Math.floor(Math.random() * lista.length)];
    }
    buscarSala("forca", { palavra: palavra, dica: categoria, chutadas: [""], erros: 0, vencedor: "" });
});

function escutarForca() {
    onValue(ref(db, `jogos_diversos/salas_forca/${minhaSalaId}`), (snap) => {
        const dados = snap.val(); if (!dados) return mudarTela("lobby");
        const st = document.getElementById("status-forca"); const board = document.getElementById("palavra-forca");
        const tc = document.getElementById("teclado-forca");
        
        // Exibe a Dica
        document.getElementById("dica-forca").textContent = `DICA: ${dados.dica}`;

        let oculta = ""; let completou = true;
        for (let l of dados.palavra) {
            if (dados.chutadas.includes(l)) oculta += l + " ";
            else { oculta += "_ "; completou = false; }
        }
        board.textContent = oculta.trim();
        document.getElementById("erros-forca").textContent = dados.erros;
        const faces = ["😎", "😐", "😟", "😨", "🥵", "😵", "💀"];
        document.getElementById("forca-img").textContent = faces[Math.min(dados.erros, 6)];

        tc.innerHTML = "";
        "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(letra => {
            const btn = document.createElement("button"); btn.className = "tecla"; btn.textContent = letra;
            if (dados.chutadas.includes(letra) || dados.status !== "jogando") btn.disabled = true;
            btn.onclick = () => {
                if(dados.vez !== meuUsuario) return showMsg("Vez do seu parceiro!");
                tocar(sons.play);
                let err = dados.erros; if(!dados.palavra.includes(letra)) err++;
                let att = { chutadas: [...dados.chutadas, letra], erros: err, vez: meuSimbolo==="P1"?dados.jogador2:dados.jogador1 };
                let novaOculta = ""; let checkWin = true;
                for (let l of dados.palavra) if (![...dados.chutadas, letra].includes(l)) checkWin = false;
                if(checkWin) { att.status = "finalizado"; att.vencedor = "dupla"; }
                else if(err >= 6) { att.status = "finalizado"; att.vencedor = "forca"; }
                update(ref(db, `jogos_diversos/salas_forca/${minhaSalaId}`), att);
            };
            tc.appendChild(btn);
        });

        if(dados.status === "aguardando") st.textContent = `Aguardando parceiro co-op...`;
        else if(dados.status === "jogando") { st.textContent = dados.vez === meuUsuario ? "Sua vez!" : "Parceiro pensando..."; } 
        else if(dados.status === "finalizado") {
            if(dados.vencedor === "dupla") { st.textContent = "🎉 SALVARAM!"; tocar(sons.win); board.textContent = dados.palavra; }
            else { st.textContent = `💀 ENFORCADO! Palavra: ${dados.palavra}`; tocar(sons.lose); }
        }
    });
}

// ================= RESTA 1 =================
let tabResta = []; let selResta = -1;
const invalidos = [0,1,5,6, 7,8,12,13, 35,36,40,41, 42,43,47,48];

document.getElementById("btn-play-resta1").addEventListener("click", () => {
    entrarTelaCheia(); mudarTela("resta1"); document.getElementById("status-resta1").textContent = "Limpe o tabuleiro!";
    tabResta = Array(49).fill(1); invalidos.forEach(i => tabResta[i] = -1); tabResta[24] = 0; desenharResta();
});

function desenharResta() {
    const b = document.getElementById("board-resta1"); b.innerHTML = "";
    tabResta.forEach((val, i) => {
        const c = document.createElement("div"); c.className = "cell-resta";
        if (val === -1) c.classList.add("invalido");
        else if (val === 0) { 
            c.classList.add("vazio"); 
            if(selResta !== -1 && ehMovimentoValido(selResta, i)) { c.classList.add("highlight"); c.onclick = () => pularResta(selResta, i); }
        }
        else if (val === 1) {
            const p = document.createElement("div"); p.className = `peca-resta ${selResta === i ? "selecionada" : ""}`;
            p.onclick = () => { selResta = i; desenharResta(); tocar(sons.click); }; c.appendChild(p);
        }
        b.appendChild(c);
    });
}
function ehMovimentoValido(de, para) {
    const rowF = Math.floor(de/7), colF = de%7, rowT = Math.floor(para/7), colT = para%7;
    if (rowF === rowT && Math.abs(colF - colT) === 2) return tabResta[de + (colT>colF?1:-1)] === 1;
    if (colF === colT && Math.abs(rowF - rowT) === 2) return tabResta[de + (rowT>rowF?7:-7)] === 1; return false;
}
function pularResta(de, para) {
    tocar(sons.play); tabResta[de] = 0; tabResta[para] = 1; 
    const pulou = de + (Math.abs(de-para)===2 ? (para>de?1:-1) : (para>de?7:-7)); tabResta[pulou] = 0; selResta = -1;
    const pinos = tabResta.filter(x=>x===1).length; let podeMover = false;
    for(let i=0; i<49; i++) if(tabResta[i]===1) { if(ehMovimentoValido(i, i-2) || ehMovimentoValido(i, i+2) || ehMovimentoValido(i, i-14) || ehMovimentoValido(i, i+14)) podeMover=true; }
    if (pinos === 1) { document.getElementById("status-resta1").textContent = "🏆 VOCÊ ZEROU O RESTA 1!"; tocar(sons.win); }
    else if (!podeMover) { document.getElementById("status-resta1").textContent = "💀 SEM MOVIMENTOS!"; tocar(sons.lose); }
    desenharResta();
}

// ================= TETRIS =================
const canvas = document.getElementById("tetris-canvas"); const ctx = canvas.getContext("2d"); ctx.scale(20, 20); 
let dropCounter = 0; let dropInterval = 1000; let lastTime = 0; 

const matrixTetris = (w,h) => { const m = []; while(h--) m.push(new Array(w).fill(0)); return m; };
let arenaT = matrixTetris(12, 20);
const criarPecaT = (t) => {
    if(t==='T') return [[0,0,0],[1,1,1],[0,1,0]]; if(t==='O') return [[2,2],[2,2]]; if(t==='L') return [[0,3,0],[0,3,0],[0,3,3]];
    if(t==='J') return [[0,4,0],[0,4,0],[4,4,0]]; if(t==='I') return [[0,5,0,0],[0,5,0,0],[0,5,0,0],[0,5,0,0]];
    if(t==='S') return [[0,6,6],[6,6,0],[0,0,0]]; if(t==='Z') return [[7,7,0],[0,7,7],[0,0,0]];
};
const coresT = [null, '#ff2a7a', '#45f3ff', '#66ff66', '#f1c40f', '#9b59b6', '#e67e22', '#e74c3c'];
let playerT = { pos: {x: 5, y: 0}, matrix: null, score: 0 };

document.getElementById("btn-play-tetris").addEventListener("click", () => {
    entrarTelaCheia(); mudarTela("tetris"); arenaT = matrixTetris(12, 20); playerT.score = 0; 
    document.getElementById("score-tetris").textContent = "0"; resetT(); updateT();
});

function drawT() {
    ctx.fillStyle = '#0b0c10'; ctx.fillRect(0,0,canvas.width, canvas.height);
    drawMatrix(arenaT, {x:0, y:0}); drawMatrix(playerT.matrix, playerT.pos);
}
function drawMatrix(matrix, offset) {
    matrix.forEach((row, y) => row.forEach((val, x) => { if(val !== 0) { ctx.fillStyle = coresT[val]; ctx.fillRect(x+offset.x, y+offset.y, 1, 1); } }));
}
function collideT(a, p) {
    const m = p.matrix, o = p.pos;
    for(let y=0; y<m.length; ++y) for(let x=0; x<m[y].length; ++x) { if(m[y][x] !== 0 && (a[y+o.y] && a[y+o.y][x+o.x]) !== 0) return true; } return false;
}
function mergeT(a, p) { p.matrix.forEach((row, y) => row.forEach((val, x) => { if(val!==0) a[y+p.pos.y][x+p.pos.x] = val; })); }
function dropT() {
    playerT.pos.y++; if(collideT(arenaT, playerT)) { playerT.pos.y--; mergeT(arenaT, playerT); resetT(); arenaSweep(); tocar(sons.play); } dropCounter = 0;
}
function moveT(dir) { playerT.pos.x += dir; if(collideT(arenaT, playerT)) playerT.pos.x -= dir; }
function rotateT(m) { for(let y=0; y<m.length; ++y) for(let x=0; x<y; ++x) [m[x][y], m[y][x]] = [m[y][x], m[x][y]]; m.forEach(row => row.reverse()); }
function playerRotate() {
    const pos = playerT.pos.x; let offset = 1; rotateT(playerT.matrix);
    while(collideT(arenaT, playerT)) { playerT.pos.x += offset; offset = -(offset + (offset>0?1:-1)); if(offset > playerT.matrix[0].length) { rotateT(playerT.matrix); rotateT(playerT.matrix); rotateT(playerT.matrix); playerT.pos.x=pos; return; } }
}
function resetT() {
    const pieces = "ILJOTSZ"; playerT.matrix = criarPecaT(pieces[Math.floor(Math.random()*pieces.length)]);
    playerT.pos.y = 0; playerT.pos.x = Math.floor(arenaT[0].length/2) - Math.floor(playerT.matrix[0].length/2);
    if(collideT(arenaT, playerT)) { arenaT.forEach(row => row.fill(0)); playerT.score = 0; document.getElementById("score-tetris").textContent = 0; tocar(sons.lose); }
}
function arenaSweep() {
    let rowCount = 1; outer: for(let y=arenaT.length-1; y>=0; --y) {
        for(let x=0; x<arenaT[y].length; ++x) if(arenaT[y][x]===0) continue outer;
        const row = arenaT.splice(y,1)[0].fill(0); arenaT.unshift(row); ++y; playerT.score += rowCount * 10; rowCount *= 2; tocar(sons.win);
    } document.getElementById("score-tetris").textContent = playerT.score;
}
function updateT(time = 0) {
    if(jogoAtual !== "tetris" && containers.tetris.style.display==="none") return;
    const dt = time - lastTime; lastTime = time; dropCounter += dt;
    if(dropCounter > dropInterval) dropT(); drawT(); tetrisAnimationFrame = requestAnimationFrame(updateT);
}
document.addEventListener("keydown", e => {
    if(containers.tetris.style.display==="none") return;
    if(e.keyCode===37) moveT(-1); else if(e.keyCode===39) moveT(1); else if(e.keyCode===40) dropT(); else if(e.keyCode===38) playerRotate();
});
document.getElementById("btn-t-left").onclick = () => moveT(-1); document.getElementById("btn-t-right").onclick = () => moveT(1);
document.getElementById("btn-t-down").onclick = () => dropT(); document.getElementById("btn-t-rotate").onclick = () => playerRotate();