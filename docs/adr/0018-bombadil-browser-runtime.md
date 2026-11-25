# ADR 0018 — Execução local das suítes Bombadil

Status aceito em 2026-11-25.

O Bombadil 0.8.0 conseguiu acessar o servidor Vite do Windows pelo WSL, mas falhou ao instrumentar os scripts através dessa conexão. O runner compila a aplicação com o modo Vite `bombadil` e serve esse build no loopback da distribuição Ubuntu que executa o navegador. Cada execução reserva sua porta, cria um diretório temporário próprio e encerra os processos descendentes que iniciou.

As suítes de sessão usam Chrome Headless Shell. As de Hub e planejamento usam o Chrome for Testing completo porque a rolagem por roda travou no Headless Shell durante a verificação do Hub. As duas variantes usam a mesma versão fixada.

A fixture inicializa os repositórios locais do navegador antes da montagem da aplicação. As ações passam pela interface e as propriedades consultam um snapshot de leitura. O runner exige que as transições previstas sejam alcançadas dentro do tempo configurado. Cada execução guarda um trace para inspeção e tentativa de reprodução. A verificação de SQLite, notificações e janelas nativas continua no ambiente Tauri. [Guia de execução](../../bombadil/README.md)
