import { initializeApp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import { getDatabase, ref, get, set, onValue, update, push, query, limitToLast, remove, onDisconnect } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-database.js";

// ================= CONFIGURAÇÃO =================
const db = getDatabase(initializeApp({
    apiKey: "AIzaSyBlig3r_GYe6QH4ZpVaYw13TtJSnETdx88", authDomain: "trick-house8060.firebaseapp.com",
    databaseURL: "https://trick-house8060-default-rtdb.firebaseio.com", projectId: "trick-house8060"
}));

// ================= ÁUDIO E FULLSCREEN =================
const sons = { click: new Audio("https://actions.google.com/sounds/v1/ui/button_click.ogg"), play: new Audio("https://actions.google.com/sounds/v1/cartoon/wood_plank_flicks.ogg"), win: new Audio("https://actions.google.com/sounds/v1/cartoon/concussive_hit_gong.ogg"), lose: new Audio("https://actions.google.com/sounds/v1/cartoon/slip.ogg"), msg: new Audio("https://actions.google.com/sounds/v1/ui/message_notification_1.ogg") };
function tocar(som) { som.currentTime = 0; som.play().catch(()=>{}); }
document.addEventListener("click", (e) => { if(e.target.tagName === 'BUTTON') tocar(sons.click); });
function entrarTelaCheia() { const elem = document.documentElement; if (elem.requestFullscreen) elem.requestFullscreen().catch(()=>{}); }
function sairTelaCheia() { if (document.exitFullscreen && document.fullscreenElement) document.exitFullscreen().catch(()=>{}); }

// ================= ESTADO GLOBAL =================
const safeKey = (str) => str.replace(/[\.\#\$\[\]]/g, '_'); 
let meuUsuario = localStorage.getItem("usuarioLogado") || "";
let jogoAtual = "", minhaSalaId = null, meuSimbolo = "", modoJogo = "multi", reqAnimFrame = null, loopInterval = null;
window.jogoSel = "";

function mudarTela(tela) {
    document.querySelectorAll('.container').forEach(c => c.style.display = "none");
    document.getElementById(tela).style.display = "block";
    if(reqAnimFrame) cancelAnimationFrame(reqAnimFrame); if(loopInterval) clearInterval(loopInterval);
}
function showMsg(txt) { document.getElementById("msg").textContent = txt; setTimeout(() => document.getElementById("msg").textContent = "", 3000); }

// ================= GLOBALS & OUVINTES (TECLADO/BOTOES) =================
window.selecionarModo = (jogo) => { 
    window.jogoSel = jogo; 
    const jogosApenasSolo = ['resta1', 'tetris', 'snake', 'race', 'ludo'];
    if(jogosApenasSolo.includes(jogo)) iniciarJogoSelecionado('solo'); else document.getElementById('modal-modo').style.display = 'block'; 
};
window.iniciarJogoSelecionado = (modo) => {
    document.getElementById('modal-modo').style.display = 'none'; modoJogo = modo; entrarTelaCheia();
    if(modo === 'multi') iniciarMulti(window.jogoSel); else iniciarSolo(window.jogoSel);
};
window.tCmd = () => {}; window.setSkD = () => {}; window.moveRace = () => {};

// Teclado para PC
document.addEventListener("keydown", (e) => {
    if(jogoAtual === 'tetris') {
        if(e.key === "ArrowLeft") window.tCmd('L'); else if(e.key === "ArrowRight") window.tCmd('RGT');
        else if(e.key === "ArrowDown") window.tCmd('D'); else if(e.key === "ArrowUp") window.tCmd('R');
    }
    else if(jogoAtual === 'snake') {
        if(e.key === "ArrowLeft" && window.skD.x !== 1) window.setSkD(-1, 0);
        else if(e.key === "ArrowUp" && window.skD.y !== 1) window.setSkD(0, -1);
        else if(e.key === "ArrowDown" && window.skD.y !== -1) window.setSkD(0, 1);
        else if(e.key === "ArrowRight" && window.skD.x !== -1) window.setSkD(1, 0);
    }
    else if(jogoAtual === 'race') {
        if(e.key === "ArrowLeft") window.moveRace(-60); else if(e.key === "ArrowRight") window.moveRace(60);
    }
});

// Listener "Nova Partida"
document.querySelectorAll('.btn-nova-partida').forEach(b => b.addEventListener('click', (e) => {
    e.target.style.display = "none";
    if(modoJogo === 'solo') iniciarSolo(jogoAtual); else resetMultiplayer(jogoAtual);
}));

function showNovaPartida(show) { const b = document.getElementById("btn-res-"+jogoAtual); if(b) b.style.display = show ? "block" : "none"; }

// ================= LOGIN, AUTH E LOBBY =================
document.getElementById("btn-register").addEventListener("click", async () => {
    const user = document.getElementById("username").value.trim().toLowerCase(), pass = document.getElementById("password").value.trim();
    if (!user || !pass) return showMsg("Preencha tudo!"); if (user === "au.costa") return showMsg("au.costa é reservado ao ADM.");
    const refUser = ref(db, `jogos_diversos/usuarios/${safeKey(user)}`);
    if ((await get(refUser)).exists()) return showMsg("Usuário já existe!");
    await set(refUser, { senha: pass }); logar(user);
});
document.getElementById("btn-login").addEventListener("click", async () => {
    const user = document.getElementById("username").value.trim().toLowerCase(), pass = document.getElementById("password").value.trim();
    if (!user || !pass) return showMsg("Preencha tudo!");
    if (user === "au.costa") { if (pass === "80605276") { logar(user); return; } else return showMsg("Senha de ADM incorreta!"); }
    const snap = await get(ref(db, `jogos_diversos/usuarios/${safeKey(user)}`));
    if (snap.exists() && snap.val().senha === pass) logar(user); else showMsg("Acesso negado!");
});

function logar(user) {
    meuUsuario = user; localStorage.setItem("usuarioLogado", user); document.getElementById("user-display").textContent = user; 
    document.getElementById("admin-panel").style.display = (user === "au.costa") ? "block" : "none";
    const myConnRef = ref(db, `jogos_diversos/presenca/${safeKey(user)}`); set(myConnRef, true); onDisconnect(myConnRef).remove();
    mudarTela("lobby-container"); iniciarLobby();
}
document.getElementById("btn-logout").addEventListener("click", () => { remove(ref(db, `jogos_diversos/presenca/${safeKey(meuUsuario)}`)); meuUsuario = ""; localStorage.removeItem("usuarioLogado"); mudarTela("auth-container"); });
if (meuUsuario) logar(meuUsuario);

function iniciarLobby() {
    onValue(query(ref(db, 'jogos_diversos/chat_global'), limitToLast(30)), (snapshot) => {
        const chatBox = document.getElementById("chat-messages"); chatBox.innerHTML = ""; let nova = false;
        snapshot.forEach((child) => {
            const msg = child.val(), div = document.createElement("div"); div.className = "chat-msg";
            const cor = msg.autor === meuUsuario ? "var(--neon-green)" : (msg.autor === "au.costa" ? "var(--neon-pink)" : "var(--neon-blue)");
            div.innerHTML = `<span class="autor" style="color: ${cor};">${msg.autor === "au.costa" ? "👑 " : ""}${msg.autor}:</span> ${msg.texto}`;
            chatBox.appendChild(div); if (msg.autor !== meuUsuario) nova = true;
        }); chatBox.scrollTop = chatBox.scrollHeight; if (nova) tocar(sons.msg);
    });
    onValue(ref(db, 'jogos_diversos/presenca'), (snap) => {
        const list = document.getElementById("online-list"); list.innerHTML = "";
        if(snap.exists()) {
            Object.keys(snap.val()).forEach(u => { if(u !== safeKey(meuUsuario)) { const tag = document.createElement("span"); tag.className = "user-tag"; tag.textContent = u; tag.onclick = () => enviarConvite(u); list.appendChild(tag); } });
        } if(list.innerHTML === "") list.innerHTML = "Ninguém online...";
    });
    onValue(ref(db, `jogos_diversos/convites/${safeKey(meuUsuario)}`), (snap) => {
        if(snap.exists()) {
            const keys = Object.keys(snap.val()); const inviteKey = keys[0]; const inv = snap.val()[inviteKey];
            document.getElementById("invite-txt").textContent = `${inv.de} convidou você para jogar: ${inv.jogo.toUpperCase()}!`; document.getElementById("invite-popup").style.display = "block";
            document.getElementById("btn-acc-inv").onclick = () => { remove(ref(db, `jogos_diversos/convites/${safeKey(meuUsuario)}/${inviteKey}`)); aceitarConvite(inv); };
            document.getElementById("btn-rej-inv").onclick = () => { remove(ref(db, `jogos_diversos/convites/${safeKey(meuUsuario)}/${inviteKey}`)); document.getElementById("invite-popup").style.display = "none"; };
        }
    });
}
document.getElementById("btn-send-msg").addEventListener("click", envMsg); document.getElementById("chat-input").addEventListener("keypress", (e) => { if (e.key === "Enter") envMsg(); });
function envMsg() { const input = document.getElementById("chat-input"); if (!input.value.trim()) return; push(ref(db, 'jogos_diversos/chat_global'), { autor: meuUsuario, texto: input.value.trim() }); input.value = ""; }

function enviarConvite(alvoSanitizado) {
    if(!window.jogoSel) return alert("Selecione um jogo antes, depois clique no nome do amigo!");
    const fakeSalaId = push(ref(db, 'temp')).key; push(ref(db, `jogos_diversos/convites/${alvoSanitizado}`), {de: meuUsuario, jogo: window.jogoSel, salaId: fakeSalaId});
    alert(`Convite enviado para ${alvoSanitizado}! Aguardando...`); modoJogo = 'multi'; entrarTelaCheia(); conectarSalaDireta(window.jogoSel, fakeSalaId, true);
}
function aceitarConvite(inv) { document.getElementById("invite-popup").style.display = "none"; modoJogo = 'multi'; entrarTelaCheia(); conectarSalaDireta(inv.jogo, inv.salaId, false); }

// ================= ADM IMPORT .TXT =================
document.getElementById("btn-import").addEventListener("click", () => {
    const cat = document.getElementById("admin-categoria").value.trim().toUpperCase(), fileInput = document.getElementById("admin-file");
    if (!cat || !fileInput.files.length) return showMsg("Defina a categoria e selecione o arquivo .txt");
    const reader = new FileReader(); reader.onload = async (e) => {
        const palavras = e.target.result.split('\n').map(p => p.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, "").toUpperCase()).filter(p => p.length > 0);
        if (palavras.length === 0) return showMsg("O arquivo está vazio!");
        await set(ref(db, `jogos_diversos/forca_palavras/${cat}`), palavras); showMsg(`Sucesso! ${palavras.length} palavras.`); document.getElementById("admin-categoria").value = ""; fileInput.value = "";
    }; reader.readAsText(fileInput.files[0]);
});

// ================= MATCHMAKING E MULTIPLAYER RESTART =================
function dadosIniciaisPadrao(jogo) {
    if(jogo === 'velha') return { tabuleiro: ["","","","","","","","",""], vencedor: "" };
    if(jogo === 'dama') return { tabuleiro: [ 0,1,0,1,0,1,0,1, 1,0,1,0,1,0,1,0, 0,1,0,1,0,1,0,1, 0,0,0,0,0,0,0,0, 0,0,0,0,0,0,0,0, 2,0,2,0,2,0,2,0, 0,2,0,2,0,2,0,2, 2,0,2,0,2,0,2,0 ], vencedor: "" };
    if(jogo === 'forca') return { palavra: "TRICK", dica: "DEFAULT", chutadas: [""], erros: 0, vencedor: "" };
    return {};
}

async function resetMultiplayer(jogo) {
    let inits = dadosIniciaisPadrao(jogo);
    if(jogo === 'forca') { 
        const snap = await get(ref(db, 'jogos_diversos/forca_palavras'));
        if(snap.exists()) { const dbP = snap.val(), cats = Object.keys(dbP); inits.dica = cats[Math.floor(Math.random()*cats.length)]; const lista = dbP[inits.dica]; inits.palavra = lista[Math.floor(Math.random()*lista.length)]; }
    }
    await update(ref(db, `jogos_diversos/salas_${jogo}/${minhaSalaId}`), { status: "jogando", vez: meuUsuario, vencedor: "", ...inits });
}

async function iniciarMulti(tipoJogo) {
    jogoAtual = tipoJogo; mudarTela(`arena-${tipoJogo}`); showNovaPartida(false);
    const stElem = document.getElementById(`st-${tipoJogo}`); if(stElem) stElem.textContent = "Procurando oponente na rede...";
    const salasRef = ref(db, `jogos_diversos/salas_${tipoJogo}`); const snapshot = await get(salasRef); let salaId = null;
    if (snapshot.exists()) { for (const key in snapshot.val()) { if (snapshot.val()[key].status === "aguardando" && snapshot.val()[key].jogador1 !== meuUsuario) { salaId = key; break; } } }
    conectarSalaDireta(tipoJogo, salaId, salaId === null);
}

async function conectarSalaDireta(tipoJogo, idForcado, isHost) {
    jogoAtual = tipoJogo; mudarTela(`arena-${tipoJogo}`); showNovaPartida(false);
    if(isHost) {
        minhaSalaId = idForcado || push(ref(db, 'temp')).key; meuSimbolo = (tipoJogo==="velha") ? "X" : (tipoJogo==="dama"? 1 : "P1");
        if(tipoJogo==="dama") document.getElementById("cor-dama").innerHTML = "<span style='color:var(--neon-pink)'>Rosa (1)</span>";
        let inits = dadosIniciaisPadrao(tipoJogo);
        if(tipoJogo === 'forca') { 
            const snap = await get(ref(db, 'jogos_diversos/forca_palavras'));
            if(snap.exists()) { const dbP = snap.val(), cats = Object.keys(dbP); inits.dica = cats[Math.floor(Math.random()*cats.length)]; const lista = dbP[inits.dica]; inits.palavra = lista[Math.floor(Math.random()*lista.length)]; }
        }
        await set(ref(db, `jogos_diversos/salas_${tipoJogo}/${minhaSalaId}`), { jogador1: meuUsuario, jogador2: "", status: "aguardando", vez: meuUsuario, ...inits });
    } else {
        minhaSalaId = idForcado; meuSimbolo = (tipoJogo==="velha") ? "O" : (tipoJogo==="dama"? 2 : "P2");
        if(tipoJogo==="dama") document.getElementById("cor-dama").innerHTML = "<span style='color:var(--neon-blue)'>Azul (2)</span>";
        await update(ref(db, `jogos_diversos/salas_${tipoJogo}/${minhaSalaId}`), { jogador2: meuUsuario, status: "jogando" });
    }
    if (tipoJogo === "velha") escutarVelha(); if (tipoJogo === "dama") escutarDama(); if (tipoJogo === "forca") escutarForca();
}

document.querySelectorAll(".btn-sair-jogo").forEach(btn => {
    btn.addEventListener("click", () => {
        sairTelaCheia(); if(minhaSalaId && jogoAtual && modoJogo === 'multi') remove(ref(db, `jogos_diversos/salas_${jogoAtual}/${minhaSalaId}`));
        minhaSalaId = null; mudarTela("lobby-container");
    });
});

// ================= INICIAR MODOS SOLO =================
function iniciarSolo(jogo) {
    jogoAtual = jogo; mudarTela(`arena-${jogo}`); showNovaPartida(false);
    if(jogo === 'velha') initSoloVelha(); if(jogo === 'dama') initSoloDama();
    if(jogo === 'forca') initSoloForca(); if(jogo === 'resta1') initSoloResta1(); if(jogo === 'tetris') initSoloTetris();
    if(jogo === 'snake') initSoloSnake(); if(jogo === 'race') initSoloRace(); if(jogo === 'ludo') initSoloLudo();
}

// ================= JOGO DA VELHA (NOVO BOT INTELIGENTE) =================
const botVelhaIA = (tab) => {
    const l = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    for(let c of l) { let v = [tab[c[0]], tab[c[1]], tab[c[2]]]; if(v.filter(x=>x==="O").length===2 && v.includes("")) return c[v.indexOf("")]; } // Ganha se puder
    for(let c of l) { let v = [tab[c[0]], tab[c[1]], tab[c[2]]]; if(v.filter(x=>x==="X").length===2 && v.includes("")) return c[v.indexOf("")]; } // Bloqueia
    if(tab[4] === "") return 4; // Centro
    let empty = tab.map((x,idx)=>x===""?idx:-1).filter(x=>x!==-1); return empty[Math.floor(Math.random()*empty.length)]; // Aleatório no fim
};

function initSoloVelha() {
    let tab = ["","","","","","","","",""]; meuSimbolo = "X"; document.getElementById("st-velha").textContent = "Sua vez (X)!"; showNovaPartida(false);
    const draw = () => {
        const b = document.getElementById("b-velha"); b.innerHTML = "";
        tab.forEach((v, i) => { const c = document.createElement("div"); c.className = `cell-velha ${v.toLowerCase()}`; c.textContent = v;
            c.onclick = () => { if(v==="" && !chk(tab)) { 
                tab[i] = "X"; tocar(sons.play); 
                if(!chk(tab)) { let m = botVelhaIA(tab); if(m !== undefined) tab[m] = "O"; chk(tab); } draw(); 
            } }; b.appendChild(c);
        });
    };
    const chk = (t) => {
        const l = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
        for(let c of l) if(t[c[0]] && t[c[0]]===t[c[1]] && t[c[0]]===t[c[2]]) { document.getElementById("st-velha").textContent = `${t[c[0]]} VENCEU!`; tocar(t[c[0]]==="X"?sons.win:sons.lose); showNovaPartida(true); return true; }
        if(!t.includes("")) { document.getElementById("st-velha").textContent = "Deu Velha!"; showNovaPartida(true); return true; } return false;
    }; draw();
}
function escutarVelha() {
    onValue(ref(db, `jogos_diversos/salas_velha/${minhaSalaId}`), (snap) => {
        const dados = snap.val(); if (!dados) return mudarTela("lobby-container");
        const st = document.getElementById("st-velha"), board = document.getElementById("b-velha"); board.innerHTML = "";
        
        if(dados.status === "jogando") showNovaPartida(false);

        dados.tabuleiro.forEach((v, i) => {
            const c = document.createElement("div"); c.className = `cell-velha ${v ? v.toLowerCase() : ""}`; c.textContent = v;
            c.onclick = async () => {
                if (dados.status !== "jogando" || v !== "" || dados.vez !== meuUsuario) return;
                tocar(sons.play); dados.tabuleiro[i] = meuSimbolo; let win = null; const l = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
                for (let x of l) if (dados.tabuleiro[x[0]] && dados.tabuleiro[x[0]]===dados.tabuleiro[x[1]] && dados.tabuleiro[x[0]]===dados.tabuleiro[x[2]]) win = meuUsuario;
                if (!win && !dados.tabuleiro.includes("")) win = "empate";
                let att = { tabuleiro: dados.tabuleiro, vez: meuSimbolo==="X"?dados.jogador2:dados.jogador1 };
                if (win) { att.status="finalizado"; att.vencedor=win; } update(ref(db, `jogos_diversos/salas_velha/${minhaSalaId}`), att);
            }; board.appendChild(c);
        });
        if(dados.status === "aguardando") st.textContent = `Aguardando...`; else if(dados.status === "jogando") st.textContent = dados.vez === meuUsuario ? "Sua vez!" : "Vez do oponente..."; 
        else if(dados.status === "finalizado") { st.textContent = dados.vencedor==="empate" ? "Deu Velha!" : (dados.vencedor===meuUsuario ? "🎉 VENCEU!" : "💀 PERDEU!"); showNovaPartida(true); }
    });
}

// ================= DAMAS (PASS & PLAY SOLO E MULTI) =================
let pecaSelecionadaDama = null, movimentosValidos = [], isComboDama = false;
let damaSoloTab = [], damaSoloTurn = 1;

function initSoloDama() {
    damaSoloTab = [ 0,1,0,1,0,1,0,1, 1,0,1,0,1,0,1,0, 0,1,0,1,0,1,0,1, 0,0,0,0,0,0,0,0, 0,0,0,0,0,0,0,0, 2,0,2,0,2,0,2,0, 0,2,0,2,0,2,0,2, 2,0,2,0,2,0,2,0 ];
    damaSoloTurn = 1; meuSimbolo = 1; isComboDama = false; pecaSelecionadaDama = null; movimentosValidos = [];
    document.getElementById("cor-dama").innerHTML = "<span style='color:var(--neon-pink)'>Pass & Play (Solo)</span>";
    document.getElementById("st-dama").textContent = "Vez do Rosa (P1)"; document.getElementById("st-dama").style.color = "var(--neon-pink)";
    showNovaPartida(false); desenharDama(damaSoloTab, true);
}

function escutarDama() {
    onValue(ref(db, `jogos_diversos/salas_dama/${minhaSalaId}`), (snapshot) => {
        const dados = snapshot.val(); if (!dados) return mudarTela("lobby-container");
        const st = document.getElementById("st-dama");
        if(dados.status === "jogando") showNovaPartida(false);
        if(dados.vez !== meuUsuario) { isComboDama = false; pecaSelecionadaDama = null; movimentosValidos = []; }
        desenharDama(dados.tabuleiro, dados.vez === meuUsuario && dados.status === "jogando");
        if (dados.status === "aguardando") st.textContent = "Esperando oponente...";
        else if (dados.status === "jogando") { st.textContent = dados.vez === meuUsuario ? (isComboDama?"Continue comendo!":"Sua vez!") : "Aguarde..."; st.style.color = dados.vez === meuUsuario ? "var(--neon-green)" : "var(--neon-pink)"; } 
        else if (dados.status === "finalizado") { if (dados.vencedor === meuUsuario) { st.textContent = "👑 VOCÊ VENCEU!"; tocar(sons.win); } else { st.textContent = "💀 VOCÊ PERDEU!"; tocar(sons.lose); } showNovaPartida(true); }
    });
}
function desenharDama(tabuleiro, minhaVez) {
    const b = document.getElementById("b-dama"); b.innerHTML = "";
    for (let i = 0; i < 64; i++) {
        const row = Math.floor(i / 8), col = i % 8, ehEscura = (row + col) % 2 !== 0;
        const c = document.createElement("div"); c.className = `cell-dama ${ehEscura ? 'dama-escura' : 'dama-clara'}`;
        if (movimentosValidos.find(m => m.to === i)) c.classList.add("highlight");
        if (ehEscura) {
            c.onclick = () => clicarCasaDama(i, tabuleiro, minhaVez);
            if (tabuleiro[i] !== 0) {
                const p = document.createElement("div"), isRei = (tabuleiro[i] === 3 || tabuleiro[i] === 4);
                p.className = `peca p${(tabuleiro[i]===1||tabuleiro[i]===3)?1:2} ${isRei?'rei':''} ${pecaSelecionadaDama===i?'selecionada':''}`; c.appendChild(p);
            }
        } b.appendChild(c);
    }
}
async function clicarCasaDama(i, tab, minhaVez) {
    if (!minhaVez) return;
    const pVal = tab[i], souDono = (meuSimbolo === 1 && (pVal === 1 || pVal === 3)) || (meuSimbolo === 2 && (pVal === 2 || pVal === 4));
    if (souDono && !isComboDama) { pecaSelecionadaDama = i; calcMovDama(i, tab); desenharDama(tab, true); tocar(sons.click); return; }
    if (pVal === 0 && pecaSelecionadaDama !== null) { const jog = movimentosValidos.find(m => m.to === i); if (jog) execJogadaDama(jog, tab); }
}
function calcMovDama(f, tab, isComboCall = false) {
    movimentosValidos = []; const v = tab[f], r = Math.floor(f / 8), c = f % 8;
    let dirsMov = v === 1 ? [[1,-1],[1,1]] : (v === 2 ? [[-1,-1],[-1,1]] : [[1,-1],[1,1],[-1,-1],[-1,1]]);
    let dirsCap = [[1,-1],[1,1],[-1,-1],[-1,1]];
    if(!isComboCall) { for (let d of dirsMov) { let tr = r + d[0], tc = c + d[1]; if (tr >= 0 && tr < 8 && tc >= 0 && tc < 8 && tab[tr*8+tc] === 0) movimentosValidos.push({from:f, to:tr*8+tc, cap:null}); } }
    for (let d of dirsCap) {
        let tr = r + d[0], tc = c + d[1];
        if (tr >= 0 && tr < 8 && tc >= 0 && tc < 8 && ehInimigo(tab[tr*8+tc])) { let jr = tr + d[0], jc = tc + d[1]; if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && tab[jr*8+jc] === 0) movimentosValidos.push({from:f, to:jr*8+jc, cap:tr*8+tc}); }
    }
}
function ehInimigo(v) { if(v===0) return false; return meuSimbolo===1 ? (v===2||v===4) : (v===1||v===3); }
async function execJogadaDama(jog, tab) {
    tocar(sons.play); let nt = [...tab]; let p = nt[jog.from]; nt[jog.from] = 0;
    const tr = Math.floor(jog.to/8); if(p===1 && tr===7) p=3; if(p===2 && tr===0) p=4; nt[jog.to] = p; 
    if(jog.cap!==null) {
        nt[jog.cap]=0; calcMovDama(jog.to, nt, true);
        if(movimentosValidos.length > 0) { 
            isComboDama = true; pecaSelecionadaDama = jog.to; 
            if(modoJogo === 'multi') await update(ref(db, `jogos_diversos/salas_dama/${minhaSalaId}`), {tabuleiro:nt});
            else { damaSoloTab = nt; desenharDama(nt, true); }
            return; 
        }
    }
    isComboDama = false; movimentosValidos=[]; pecaSelecionadaDama=null;
    
    if(modoJogo === 'multi') {
        const dados = (await get(ref(db, `jogos_diversos/salas_dama/${minhaSalaId}`))).val();
        const prox = meuSimbolo === 1 ? dados.jogador2 : dados.jogador1, ini1 = meuSimbolo===1?2:1, ini2 = meuSimbolo===1?4:3, numIni = nt.filter(x => x===ini1 || x===ini2).length;
        let att = {tabuleiro:nt, vez:prox}; if(numIni===0) {att.status="finalizado"; att.vencedor=meuUsuario;} await update(ref(db, `jogos_diversos/salas_dama/${minhaSalaId}`), att);
    } else {
        damaSoloTab = nt; damaSoloTurn = damaSoloTurn === 1 ? 2 : 1; meuSimbolo = damaSoloTurn; 
        const numIni = nt.filter(x => x===(damaSoloTurn===1?2:1) || x===(damaSoloTurn===1?4:3)).length;
        if(numIni===0) { document.getElementById("st-dama").textContent = `P${damaSoloTurn===1?2:1} VENCEU!`; showNovaPartida(true); }
        else { document.getElementById("st-dama").textContent = `Vez do ${damaSoloTurn===1?"Rosa (P1)":"Azul (P2)"}`; document.getElementById("st-dama").style.color = damaSoloTurn===1 ? "var(--neon-pink)" : "var(--neon-blue)"; }
        desenharDama(nt, true);
    }
}

// ================= FORCA =================
async function initSoloForca() {
    let pal = "TRICK", d = "DEFAULT", c=[], err=0; showNovaPartida(false);
    const snap = await get(ref(db, 'jogos_diversos/forca_palavras'));
    if(snap.exists()) { const dbP = snap.val(), cats = Object.keys(dbP); d = cats[Math.floor(Math.random()*cats.length)]; const l = dbP[d]; pal = l[Math.floor(Math.random()*l.length)]; }
    document.getElementById("dica-forca").textContent = `DICA: ${d}`; document.getElementById("st-forca").textContent = "Jogue Solo!";
    
    const drawF = () => {
        let oc = ""; for(let l of pal) { if(l === ' ' || l === '-' || c.includes(l)) oc += l + " "; else oc += "_ "; }
        document.getElementById("palavra-forca").textContent = oc.trim(); document.getElementById("erros-forca").textContent = err;
        document.getElementById("forca-img").textContent = ["😎","😐","😟","😨","🥵","😵","💀"][Math.min(err, 6)];
        document.getElementById("teclado-forca").innerHTML="";

        "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(lt => {
            const btn = document.createElement("button"); btn.className="tecla"; btn.textContent=lt; 
            let won = !pal.split('').some(x => x !== ' ' && x !== '-' && !c.includes(x));
            if(c.includes(lt) || err >= 6 || won) btn.disabled=true;
            
            btn.onclick = () => { 
                tocar(sons.play); c.push(lt); if(!pal.includes(lt)) err++; 
                let currentWon = !pal.split('').some(x => x !== ' ' && x !== '-' && !c.includes(x));
                if(err>=6) { document.getElementById("st-forca").textContent=`💀 PERDEU! Era: ${pal}`; tocar(sons.lose); document.getElementById("palavra-forca").textContent=pal; showNovaPartida(true); } 
                else if(currentWon) { document.getElementById("st-forca").textContent="🎉 VENCEU!"; tocar(sons.win); showNovaPartida(true); } 
                drawF();
            }; document.getElementById("teclado-forca").appendChild(btn);
        });
    }; drawF();
}
function escutarForca() {
    onValue(ref(db, `jogos_diversos/salas_forca/${minhaSalaId}`), (snap) => {
        const dados = snap.val(); if (!dados) return mudarTela("lobby-container");
        const st = document.getElementById("st-forca"), board = document.getElementById("palavra-forca"), tc = document.getElementById("teclado-forca");
        document.getElementById("dica-forca").textContent = `DICA: ${dados.dica}`;
        if(dados.status === "jogando") showNovaPartida(false);
        
        let oculta = ""; for (let l of dados.palavra) { if (l === ' ' || l === '-' || dados.chutadas.includes(l)) oculta += l + " "; else oculta += "_ "; }
        board.textContent = oculta.trim(); document.getElementById("erros-forca").textContent = dados.erros;
        document.getElementById("forca-img").textContent = ["😎", "😐", "😟", "😨", "🥵", "😵", "💀"][Math.min(dados.erros, 6)];
        tc.innerHTML = "";
        "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(letra => {
            const btn = document.createElement("button"); btn.className = "tecla"; btn.textContent = letra;
            if (dados.chutadas.includes(letra) || dados.status !== "jogando") btn.disabled = true;
            btn.onclick = () => {
                if(dados.vez !== meuUsuario) return showMsg("Vez do parceiro!"); tocar(sons.play); let err = dados.erros; if(!dados.palavra.includes(letra)) err++;
                let att = { chutadas: [...dados.chutadas, letra], erros: err, vez: meuSimbolo==="P1"?dados.jogador2:dados.jogador1 };
                let checkWin = true; for (let l of dados.palavra) { if (l !== ' ' && l !== '-' && ![...dados.chutadas, letra].includes(l)) checkWin = false; }
                if(checkWin) { att.status = "finalizado"; att.vencedor = "dupla"; } else if(err >= 6) { att.status = "finalizado"; att.vencedor = "forca"; }
                update(ref(db, `jogos_diversos/salas_forca/${minhaSalaId}`), att);
            }; tc.appendChild(btn);
        });
        if(dados.status === "aguardando") st.textContent = `Aguardando parceiro...`; else if(dados.status === "jogando") { st.textContent = dados.vez === meuUsuario ? "Sua vez!" : "Parceiro pensando..."; } else if(dados.status === "finalizado") { if(dados.vencedor === "dupla") { st.textContent = "🎉 SALVARAM!"; tocar(sons.win); board.textContent = dados.palavra; } else { st.textContent = `💀 ENFORCADO! Palavra: ${dados.palavra}`; tocar(sons.lose); } showNovaPartida(true); }
    });
}

// ================= RESTA 1 =================
let tabResta = [], selResta = -1; const invalidos = [0,1,5,6, 7,8,12,13, 35,36,40,41, 42,43,47,48];
function initSoloResta1() { document.getElementById("st-resta1").textContent = "Limpe o tabuleiro!"; tabResta = Array(49).fill(1); invalidos.forEach(i => tabResta[i] = -1); tabResta[24] = 0; showNovaPartida(false); desenharResta(); }
function desenharResta() {
    const b = document.getElementById("b-resta1"); b.innerHTML = "";
    tabResta.forEach((val, i) => {
        const c = document.createElement("div"); c.className = "cell-resta";
        if (val === -1) c.classList.add("invalido");
        else if (val === 0) { c.classList.add("vazio"); if(selResta !== -1 && valResta(selResta, i)) { c.classList.add("highlight"); c.onclick = () => pularResta(selResta, i); } }
        else if (val === 1) { const p = document.createElement("div"); p.className = `peca-resta ${selResta === i ? "selecionada" : ""}`; p.onclick = () => { selResta = i; desenharResta(); tocar(sons.click); }; c.appendChild(p); } b.appendChild(c);
    });
}
function valResta(de, para) { const rowF = Math.floor(de/7), colF = de%7, rowT = Math.floor(para/7), colT = para%7; if (rowF === rowT && Math.abs(colF - colT) === 2) return tabResta[de + (colT>colF?1:-1)] === 1; if (colF === colT && Math.abs(rowF - rowT) === 2) return tabResta[de + (rowT>rowF?7:-7)] === 1; return false; }
function pularResta(de, para) { tocar(sons.play); tabResta[de] = 0; tabResta[para] = 1; const pulou = de + (Math.abs(de-para)===2 ? (para>de?1:-1) : (para>de?7:-7)); tabResta[pulou] = 0; selResta = -1; const pinos = tabResta.filter(x=>x===1).length; let podeMover = false; for(let i=0; i<49; i++) if(tabResta[i]===1) { if(valResta(i, i-2) || valResta(i, i+2) || valResta(i, i-14) || valResta(i, i+14)) podeMover=true; } if (pinos === 1) { document.getElementById("st-resta1").textContent = "🏆 VOCÊ ZEROU O RESTA 1!"; tocar(sons.win); showNovaPartida(true); } else if (!podeMover) { document.getElementById("st-resta1").textContent = "💀 SEM MOVIMENTOS!"; tocar(sons.lose); showNovaPartida(true); } desenharResta(); }

// ================= LUDO FIEL =================
let luP=[{c:"#ff2a7a",p:[-1,-1,-1,-1]},{c:"#66ff66",p:[-1,-1,-1,-1]},{c:"#f1c40f",p:[-1,-1,-1,-1]},{c:"#45f3ff",p:[-1,-1,-1,-1]}], luTurn=0;
function initSoloLudo() { luP.forEach(pl=>pl.p=[-1,-1,-1,-1]); luTurn=0; drawLudo(); document.getElementById("st-ludo").textContent="Vez do Vermelho"; showNovaPartida(true); }
document.getElementById("btn-dice").onclick = () => { 
    let d = Math.floor(Math.random()*6)+1; document.getElementById("btn-dice").textContent = ["⚀","⚁","⚂","⚃","⚄","⚅"][d-1]; tocar(sons.play);
    let m = luP[luTurn].p.findIndex(x=>x!==-1&&x+d<=56); if(m===-1 && d===6) m = luP[luTurn].p.findIndex(x=>x===-1);
    if(m!==-1){ if(luP[luTurn].p[m]===-1) luP[luTurn].p[m]=0; else luP[luTurn].p[m]+=d; }
    if(d!==6) luTurn=(luTurn+1)%4; document.getElementById("st-ludo").textContent=["Vermelho","Verde","Amarelo","Azul"][luTurn]; drawLudo();
};
function drawLudo() {
    let ctx=document.getElementById("cv-ludo").getContext("2d"); ctx.fillStyle="#fff"; ctx.fillRect(0,0,400,400);
    ctx.fillStyle="#ff2a7a"; ctx.fillRect(0,0,160,160); ctx.fillStyle="#66ff66"; ctx.fillRect(240,0,160,160);
    ctx.fillStyle="#45f3ff"; ctx.fillRect(0,240,160,160); ctx.fillStyle="#f1c40f"; ctx.fillRect(240,240,160,160);
    ctx.fillStyle="#000"; ctx.strokeRect(160,0,80,160); ctx.strokeRect(0,160,160,80); ctx.strokeRect(240,160,160,80); ctx.strokeRect(160,240,80,160);
    luP.forEach((pl, i) => { ctx.fillStyle=pl.c; pl.p.forEach((pos, j) => {
        let x, y; if(pos===-1){ let basX=[40,280,280,40][i], basY=[40,40,280,280][i]; x=basX+(j%2)*80; y=basY+Math.floor(j/2)*80; } else { x=200+(Math.random()*20-10); y=200+(Math.random()*20-10); } 
        ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    });});
}

// ================= TETRIS =================
const cvT = document.getElementById("cv-tetris"), ctxT = cvT.getContext("2d"); ctxT.scale(20, 20); 
let dropC = 0, lastT = 0, arT = [], pcT = { pos: {x:5,y:0}, mat: null, s: 0 };
const cMat=(w,h)=>{ const m=[]; while(h--)m.push(new Array(w).fill(0)); return m; }, cPc=(t)=>{ if(t==='T')return[[0,0,0],[1,1,1],[0,1,0]]; if(t==='O')return[[2,2],[2,2]]; if(t==='L')return[[0,3,0],[0,3,0],[0,3,3]]; if(t==='J')return[[0,4,0],[0,4,0],[4,4,0]]; if(t==='I')return[[0,5,0,0],[0,5,0,0],[0,5,0,0],[0,5,0,0]]; if(t==='S')return[[0,6,6],[6,6,0],[0,0,0]]; if(t==='Z')return[[7,7,0],[0,7,7],[0,0,0]]; }; const corT=[null,'#ff2a7a','#45f3ff','#66ff66','#f1c40f','#9b59b6','#e67e22','#e74c3c'];
function initSoloTetris() { showNovaPartida(false); arT = cMat(12,20); pcT.s=0; document.getElementById("pts-tetris").textContent="0"; rT(); upT(); }
function dMT(m, o){ m.forEach((r,y)=>r.forEach((v,x)=>{ if(v!==0){ctxT.fillStyle=corT[v]; ctxT.fillRect(x+o.x, y+o.y, 1, 1);} })); }
function clT(a,p){ for(let y=0;y<p.mat.length;++y)for(let x=0;x<p.mat[y].length;++x)if(p.mat[y][x]!==0&&(a[y+p.pos.y]&&a[y+p.pos.y][x+p.pos.x])!==0)return true; return false; }
function mT(a,p){ p.mat.forEach((r,y)=>r.forEach((v,x)=>{ if(v!==0)a[y+p.pos.y][x+p.pos.x]=v; })); }
function rT(){ pcT.mat=cPc("ILJOTSZ"[Math.floor(Math.random()*7)]); pcT.pos.y=0; pcT.pos.x=Math.floor(arT[0].length/2)-Math.floor(pcT.mat[0].length/2); if(clT(arT,pcT)){arT.forEach(r=>r.fill(0)); pcT.s=0; tocar(sons.lose); showNovaPartida(true); } }
function swT(){ let rc=1; out:for(let y=19;y>=0;--y){ for(let x=0;x<12;++x)if(arT[y][x]===0)continue out; const r=arT.splice(y,1)[0].fill(0); arT.unshift(r); ++y; pcT.s+=rc*10; rc*=2; tocar(sons.win); } document.getElementById("pts-tetris").textContent=pcT.s; }
window.tCmd=(c)=>{ 
    if(document.getElementById("btn-res-tetris").style.display === "block") return;
    if(c==='L'){pcT.pos.x--;if(clT(arT,pcT))pcT.pos.x++;} if(c==='RGT'){pcT.pos.x++;if(clT(arT,pcT))pcT.pos.x--;} 
    if(c==='D'){pcT.pos.y++;if(clT(arT,pcT)){pcT.pos.y--; mT(arT,pcT); rT(); swT(); tocar(sons.play);} dropC=0;} 
    if(c==='R'){ let pos=pcT.pos.x, o=1; let rot=pcT.mat.map((r,i)=>pcT.mat.map(v=>v[i]).reverse()); pcT.mat=rot; while(clT(arT,pcT)){ pcT.pos.x+=o; o=-(o+(o>0?1:-1)); if(o>pcT.mat[0].length){ pcT.mat=rot.map((r,i)=>rot.map(v=>v[i]).reverse()); pcT.pos.x=pos; return; } } } 
};
function upT(t=0){ if(jogoAtual!=='tetris' || document.getElementById("btn-res-tetris").style.display === "block") return; let dt=t-lastT; lastT=t; dropC+=dt; if(dropC>1000)window.tCmd('D'); ctxT.fillStyle='#0b0c10'; ctxT.fillRect(0,0,12,20); dMT(arT,{x:0,y:0}); dMT(pcT.mat,pcT.pos); reqAnimFrame=requestAnimationFrame(upT); }

// ================= SNAKE =================
let sk=[], skA={x:5,y:5}, skS=0; window.skD = {x:1, y:0};
window.setSkD = (dx,dy) => { window.skD = {x:dx, y:dy}; };
function initSoloSnake() { sk=[{x:10,y:10}]; window.skD={x:1,y:0}; skA={x:Math.floor(Math.random()*15),y:Math.floor(Math.random()*15)}; skS=0; document.getElementById("pts-snake").textContent="0"; showNovaPartida(false); loopInterval=setInterval(upS,100); }
function upS() {
    let nx=sk[0].x+window.skD.x, ny=sk[0].y+window.skD.y;
    if(nx<0||nx>=15||ny<0||ny>=15||sk.some(s=>s.x===nx&&s.y===ny)) { tocar(sons.lose); clearInterval(loopInterval); showNovaPartida(true); return; }
    sk.unshift({x:nx,y:ny}); if(nx===skA.x&&ny===skA.y){ skA={x:Math.floor(Math.random()*15),y:Math.floor(Math.random()*15)}; skS+=10; document.getElementById("pts-snake").textContent=skS; tocar(sons.win); } else sk.pop();
    let c=document.getElementById("cv-snake").getContext("2d"); c.fillStyle="#0b0c10"; c.fillRect(0,0,300,300); c.fillStyle="#ff4d4d"; c.fillRect(skA.x*20,skA.y*20,18,18); c.fillStyle="#66ff66"; sk.forEach(s=>c.fillRect(s.x*20,s.y*20,18,18));
}

// ================= RACE (FÓRMULA 1) =================
window.rCar={x:100,y:320}; let rObs=[], rS=0, raceSpeed = 5;
window.moveRace = (dx) => { window.rCar.x = Math.max(20, Math.min(180, window.rCar.x + dx)); };
function drawF1(c, x, y, color) {
    c.fillStyle = color; c.fillRect(x+15, y+5, 10, 40); // Chassi
    c.fillRect(x+5, y+20, 30, 15); // Sidepods
    c.fillStyle = "#ddd"; c.fillRect(x+10, y, 20, 5); // Asa frontal
    c.fillRect(x+10, y+45, 20, 5); // Asa traseira
    c.fillStyle = "#222"; c.fillRect(x+2, y+5, 6, 12); c.fillRect(x+32, y+5, 6, 12); // Pneus Frontais
    c.fillRect(x, y+33, 8, 14); c.fillRect(x+32, y+33, 8, 14); // Pneus Traseiros
}
function initSoloRace() { 
    if(reqAnimFrame) cancelAnimationFrame(reqAnimFrame); 
    window.rCar={x:100,y:320}; rObs=[]; rS=0; raceSpeed=5; 
    document.getElementById("pts-race").textContent="0"; showNovaPartida(false); upR(); 
}
function upR() { 
    if(jogoAtual!=='race') return;
    let c=document.getElementById("cv-race").getContext("2d"); c.fillStyle="#0b0c10"; c.fillRect(0,0,240,400);
    c.strokeStyle="#444"; c.beginPath(); c.moveTo(80,0); c.lineTo(80,400); c.moveTo(160,0); c.lineTo(160,400); c.stroke();
    
    if(Math.random()<0.03) rObs.push({x:[20,100,180][Math.floor(Math.random()*3)], y:-60, cor:['#f1c40f', '#45f3ff', '#66ff66'][Math.floor(Math.random()*3)]});
    
    raceSpeed = 5 + Math.floor(rS / 100) * 1; // Aumenta 1x a cada 100 pontos
    let bateu = false;

    rObs.forEach((o,i)=>{ 
        o.y += raceSpeed; drawF1(c, o.x, o.y, o.cor); 
        if(o.y>400){ rObs.splice(i,1); rS+=10; document.getElementById("pts-race").textContent=rS; tocar(sons.win); } 
        if(o.y+50>window.rCar.y && o.y<window.rCar.y+50 && o.x===window.rCar.x){ bateu = true; } 
    });
    drawF1(c, window.rCar.x, window.rCar.y, "#ff2a7a");
    
    if(bateu) { tocar(sons.lose); showNovaPartida(true); return; } // Retorna sem chamar o próximo frame (zera o loop)
    reqAnimFrame=requestAnimationFrame(upR);
}