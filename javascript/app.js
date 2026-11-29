/* ==========================================================
   Reabilita+ | comportamento geral do site
   Guarda as contas no localStorage do navegador.
   ========================================================== */

(function () {
    'use strict';

    var CHAVE_USUARIOS = 'reabilita_usuarios';
    var CHAVE_SESSAO = 'reabilita_sessao';

    /* ---------- armazenamento ---------- */

    function lerUsuarios() {
        try {
            return JSON.parse(localStorage.getItem(CHAVE_USUARIOS)) || [];
        } catch (erro) {
            return [];
        }
    }

    function salvarUsuarios(lista) {
        localStorage.setItem(CHAVE_USUARIOS, JSON.stringify(lista));
    }

    // a senha nunca é guardada pura: só o resumo SHA-256 com um "sal" por conta
    async function gerarHash(senha, sal) {
        var bytes = new TextEncoder().encode(sal + senha);
        var resumo = await crypto.subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(resumo))
            .map(function (b) { return b.toString(16).padStart(2, '0'); })
            .join('');
    }

    function gerarSal() {
        var lixo = new Uint8Array(16);
        crypto.getRandomValues(lixo);
        return Array.from(lixo).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    }

    function entrar(login) {
        sessionStorage.setItem(CHAVE_SESSAO, login);
        window.location.href = 'inicio.html';
    }

    /* ---------- menu do topo no celular ---------- */

    function iniciarMenu() {
        var botao = document.querySelector('.botao-menu');
        var menu = document.querySelector('.topo-menu');
        if (!botao || !menu) return;

        botao.addEventListener('click', function () {
            var aberto = menu.classList.toggle('aberto');
            botao.setAttribute('aria-expanded', aberto);
        });

        menu.addEventListener('click', function (e) {
            if (e.target.tagName === 'A') menu.classList.remove('aberto');
        });
    }

    /* ---------- coluna vertebral animada ---------- */

    // as vértebras começam tortas e se alinham: a ideia da evolução do tratamento
    function desenharColuna() {
        document.querySelectorAll('[data-coluna]').forEach(function (area) {
            var ns = 'http://www.w3.org/2000/svg';
            var svg = document.createElementNS(ns, 'svg');
            svg.setAttribute('viewBox', '0 0 200 360');
            svg.setAttribute('role', 'img');
            svg.setAttribute('aria-label', 'Coluna vertebral se alinhando aos poucos');

            var eixo = document.createElementNS(ns, 'line');
            eixo.setAttribute('x1', 100); eixo.setAttribute('x2', 100);
            eixo.setAttribute('y1', 10);  eixo.setAttribute('y2', 350);
            eixo.setAttribute('class', 'eixo');
            svg.appendChild(eixo);

            var total = 12;
            for (var i = 0; i < total; i++) {
                var largura = 74 - Math.abs(i - 5) * 3;
                var v = document.createElementNS(ns, 'rect');
                v.setAttribute('class', 'vertebra');
                v.setAttribute('x', 100 - largura / 2);
                v.setAttribute('y', 14 + i * 28);
                v.setAttribute('width', largura);
                v.setAttribute('height', 20);
                v.setAttribute('rx', 8);
                // desvio em forma de "S", como uma escoliose leve
                var desvio = Math.round(Math.sin(i / 1.7) * 26);
                v.style.setProperty('--desvio', desvio + 'px');
                v.style.setProperty('--giro', Math.round(desvio / 3) + 'deg');
                v.style.animationDelay = (i * 0.06) + 's';
                svg.appendChild(v);
            }
            area.appendChild(svg);
        });
    }

    /* ---------- aparecer ao rolar ---------- */

    function iniciarRevelar() {
        var itens = document.querySelectorAll('.revelar');
        if (!('IntersectionObserver' in window)) {
            itens.forEach(function (i) { i.classList.add('visivel'); });
            return;
        }
        var observador = new IntersectionObserver(function (entradas) {
            entradas.forEach(function (e) {
                if (e.isIntersecting) {
                    e.target.classList.add('visivel');
                    observador.unobserve(e.target);
                }
            });
        }, { threshold: 0.15 });
        itens.forEach(function (i) { observador.observe(i); });
    }

    /* ---------- mostrar / ocultar senha ---------- */

    function iniciarVerSenha() {
        document.querySelectorAll('.ver-senha').forEach(function (botao) {
            botao.addEventListener('click', function () {
                var campo = document.getElementById(botao.dataset.alvo);
                var oculta = campo.type === 'password';
                campo.type = oculta ? 'text' : 'password';
                botao.textContent = oculta ? 'Ocultar' : 'Mostrar';
            });
        });
    }

    function mostrarErros(lista) {
        var caixa = document.getElementById('erros');
        if (!caixa) return;
        caixa.innerHTML = '';
        lista.forEach(function (texto) {
            var p = document.createElement('div');
            p.textContent = texto; // textContent evita injetar HTML
            caixa.appendChild(p);
        });
        caixa.hidden = lista.length === 0;
    }

    /* ---------- login ---------- */

    function iniciarLogin() {
        var form = document.getElementById('form-login');
        if (!form) return;

        form.addEventListener('submit', async function (e) {
            e.preventDefault();
            var login = form.login.value.trim().toLowerCase();
            var senha = form.senha.value;

            if (!login || !senha) {
                mostrarErros(['Preencha o usuário e a senha.']);
                return;
            }

            var conta = lerUsuarios().find(function (u) { return u.login === login; });
            var ok = false;
            if (conta) {
                ok = (await gerarHash(senha, conta.sal)) === conta.hash;
            }

            if (!ok) {
                mostrarErros(['Usuário ou senha incorretos.']);
                return;
            }
            entrar(conta.login);
        });
    }

    /* ---------- cadastro ---------- */

    function forcaDaSenha(senha) {
        var pontos = 0;
        if (senha.length >= 6) pontos++;
        if (senha.length >= 10) pontos++;
        if (/[A-Z]/.test(senha) && /[a-z]/.test(senha)) pontos++;
        if (/\d/.test(senha)) pontos++;
        if (/[^A-Za-z0-9]/.test(senha)) pontos++;
        return pontos; // 0 a 5
    }

    function iniciarCadastro() {
        var form = document.getElementById('form-cadastro');
        if (!form) return;

        var barra = document.querySelector('.forca span');
        var texto = document.querySelector('.forca-texto');
        var niveis = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte', 'Muito forte'];
        var cores = ['#C62828', '#E4501A', '#E5A400', '#7DB82F', '#1E9E6A', '#0B7A55'];

        form.senha.addEventListener('input', function () {
            var f = form.senha.value ? forcaDaSenha(form.senha.value) : 0;
            barra.style.width = (form.senha.value ? (f + 1) / 6 * 100 : 0) + '%';
            barra.style.background = cores[f];
            texto.textContent = form.senha.value ? 'Senha: ' + niveis[f] : '';
        });

        form.addEventListener('submit', async function (e) {
            e.preventDefault();
            var nome = form.nome.value.trim();
            var login = form.login.value.trim().toLowerCase();
            var senha = form.senha.value;
            var confirmar = form.confirmar.value;
            var erros = [];

            if (nome.length < 3) {
                erros.push('Informe seu nome completo.');
            }
            if (!/^[a-z0-9._-]{3,50}$/.test(login)) {
                erros.push('O usuário deve ter de 3 a 50 caracteres: letras, números, ponto, traço ou sublinhado.');
            }
            if (senha.length < 6 || senha.length > 64) {
                erros.push('A senha deve ter de 6 a 64 caracteres.');
            }
            if (senha !== confirmar) {
                erros.push('A confirmação não é igual à senha.');
            }

            var usuarios = lerUsuarios();
            if (!erros.length && usuarios.some(function (u) { return u.login === login; })) {
                erros.push('Esse usuário já existe. Escolha outro.');
            }

            mostrarErros(erros);
            if (erros.length) return;

            var sal = gerarSal();
            usuarios.push({
                id: Date.now(),
                nome: nome,
                login: login,
                sal: sal,
                hash: await gerarHash(senha, sal)
            });
            salvarUsuarios(usuarios);
            entrar(login);
        });
    }

    /* ---------- partida ---------- */

    document.addEventListener('DOMContentLoaded', function () {
        iniciarMenu();
        desenharColuna();
        iniciarRevelar();
        iniciarVerSenha();
        iniciarLogin();
        iniciarCadastro();
    });
})();