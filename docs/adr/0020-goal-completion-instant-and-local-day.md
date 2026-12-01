# 0020. Instante e dia local da conclusão de metas

## Status

Aceito em 30/11/2026.

## Contexto

Uma meta recorrente concluída às 22h30 de 30 de novembro em São Paulo pertence ao dia 30, mesmo quando o relógio UTC já marca 01h30 de 1º de dezembro. A conclusão direta combinava a data local com a hora UTC. A cascata do marco gravava o instante UTC. Os dois caminhos usavam o mesmo campo, e a avaliação da recorrência lia seu prefixo.

## Decisão

Para novas conclusões, gravar o instante em `completed_at` e o dia local em `completed_local_date`, ambos derivados da mesma leitura do relógio. Aplicar a regra também às metas concluídas pela mudança de estado do marco. Ao sair do estado concluído, limpar as duas marcas. A avaliação diária usa o dia gravado mesmo depois de uma mudança de fuso.

Nas conclusões anteriores à migração, preservar `completed_at` e usar seu prefixo civil válido como dia legado. A origem da marca antiga se perdeu e converter todos os valores pelo fuso atual alteraria o histórico que algumas pessoas já viram. Uma meta recorrente com marca ilegível depende das sessões para comprovar o foco realizado naquele dia.

## Consequências

A contagem de metas cumpridas em um marco acompanha a avaliação da recorrência para o dia consultado. O tempo acumulado do marco continua incluindo sessões de dias anteriores, conforme o [ADR 0015](0015-milestone-multiday-focus-aggregation.md). Uma correção futura de um instante legado exigiria evidência adicional sobre sua origem.
