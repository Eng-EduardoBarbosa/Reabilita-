/* ==========================================================
   Reabilita+ | menu lateral das telas internas
   Confere o login, mostra o usuário e controla abrir/sair.
   ========================================================== */

(function () {
    'use strict';

    var usuario = Reabilita.usuarioAtual();
    if (!usuario) {
        window.location.replace('login.html');
        return;
    }

    document.addEventListener('DOMContentLoaded', function () {
        document.getElementById('nome-usuario').textContent = usuario.login;

        function alternar(abrir) {
            document.body.classList.toggle('menu-aberto', abrir);
        }

        document.getElementById('abrir-menu').addEventListener('click', function () {
            alternar(!document.body.classList.contains('menu-aberto'));
        });
        document.getElementById('fundo-menu').addEventListener('click', function () { alternar(false); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') alternar(false); });

        document.getElementById('sair').addEventListener('click', function () {
            sessionStorage.removeItem('reabilita_sessao');
            window.location.href = 'login.html';
        });
    });
})();