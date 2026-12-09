<!-- src/components/ui/Pagination.vue -->
<script setup>
    import { computed, watch } from 'vue';
    import {
        ChevronLeft,
        ChevronRight,
        ChevronsLeft,
        ChevronsRight,
        MoreHorizontal
    } from '@lucide/vue';
    import { cn } from '@/utils/cn';
    import Button from './Button.vue';

    // Gerencia a pagina atual (base 1)
    const modelValue = defineModel({ type: Number, default: 1 });

    const props = defineProps({
        totalItems: { type: Number, required: true },
        itemsPerPage: { type: Number, default: 20 },
        siblingCount: { type: Number, default: 1 },
        showInfo: { type: Boolean, default: true },
        showEdges: { type: Boolean, default: false },
        hideOnSinglePage: { type: Boolean, default: false },
        disabled: { type: Boolean, default: false },
        class: { type: [String, Object, Array], default: '' }
    });

    const emit = defineEmits(['change']);

    const itensPorPaginaSeguro = computed(() => Math.max(1, Number(props.itemsPerPage) || 20));
    const totalItensSeguro = computed(() => Math.max(0, Number(props.totalItems) || 0));

    const totalPaginas = computed(() => {
        if (totalItensSeguro.value === 0) return 1;
        return Math.max(1, Math.ceil(totalItensSeguro.value / itensPorPaginaSeguro.value));
    });

    const paginaAtual = computed(() => {
        const valor = Math.floor(Number(modelValue.value) || 1);
        return Math.min(Math.max(1, valor), totalPaginas.value);
    });

    // Mantem o v-model dentro dos limites quando filtros reduzem o total de paginas
    watch(
        totalPaginas,
        (novoTotal) => {
            if (modelValue.value > novoTotal) {
                modelValue.value = novoTotal;
            } else if (modelValue.value < 1) {
                modelValue.value = 1;
            }
        }
    );

    const indiceInicial = computed(() => {
        if (totalItensSeguro.value === 0) return 0;
        return (paginaAtual.value - 1) * itensPorPaginaSeguro.value + 1;
    });

    const indiceFinal = computed(() => {
        return Math.min(paginaAtual.value * itensPorPaginaSeguro.value, totalItensSeguro.value);
    });

    const exibirComponente = computed(() => {
        if (totalItensSeguro.value === 0) return false;
        if (props.hideOnSinglePage && totalPaginas.value <= 1) return false;
        return props.showInfo || totalPaginas.value > 1;
    });

    const criarIntervalo = (inicio, fim) => {
        const lista = [];
        for (let i = inicio; i <= fim; i++) {
            lista.push({ type: 'page', value: i, key: `page-${i}` });
        }
        return lista;
    };

    // Calcula os itens numericos mantendo quantidade estavel de slots para evitar saltos de layout
    const itensPaginacao = computed(() => {
        const total = totalPaginas.value;
        const atual = paginaAtual.value;
        const vizinhos = Math.max(0, Math.floor(Number(props.siblingCount) || 1));
        const totalSlots = vizinhos * 2 + 5;

        if (total <= totalSlots) {
            return criarIntervalo(1, total);
        }

        const esquerda = Math.max(atual - vizinhos, 1);
        const direita = Math.min(atual + vizinhos, total);

        const mostrarReticenciasEsquerda = esquerda > 3;
        const mostrarReticenciasDireita = direita < total - 2;

        if (!mostrarReticenciasEsquerda && mostrarReticenciasDireita) {
            const quantidadeEsquerda = 3 + 2 * vizinhos;
            return [
                ...criarIntervalo(1, quantidadeEsquerda),
                { type: 'ellipsis', key: 'ellipsis-right' },
                { type: 'page', value: total, key: `page-${total}` }
            ];
        }

        if (mostrarReticenciasEsquerda && !mostrarReticenciasDireita) {
            const quantidadeDireita = 3 + 2 * vizinhos;
            return [
                { type: 'page', value: 1, key: 'page-1' },
                { type: 'ellipsis', key: 'ellipsis-left' },
                ...criarIntervalo(total - quantidadeDireita + 1, total)
            ];
        }

        return [
            { type: 'page', value: 1, key: 'page-1' },
            { type: 'ellipsis', key: 'ellipsis-left' },
            ...criarIntervalo(esquerda, direita),
            { type: 'ellipsis', key: 'ellipsis-right' },
            { type: 'page', value: total, key: `page-${total}` }
        ];
    });

    const irParaPagina = (pagina) => {
        if (props.disabled) return;
        const destino = Math.min(Math.max(1, pagina), totalPaginas.value);
        if (destino === paginaAtual.value) return;

        modelValue.value = destino;
        emit('change', destino);
    };
</script>

<template>
    <nav
        v-if="exibirComponente"
        aria-label="Paginação"
        :class="
            cn(
                'flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/20',
                props.class
            )
        "
    >
        <!-- Resumo de exibicao -->
        <p
            v-if="showInfo"
            class="text-xs text-muted-foreground tabular-nums"
        >
            Mostrando
            <strong class="font-semibold text-foreground">{{ indiceInicial }}–{{ indiceFinal }}</strong>
            de
            <strong class="font-semibold text-foreground">{{ totalItensSeguro }}</strong>
        </p>

        <!-- Controles de navegacao -->
        <div
            v-if="totalPaginas > 1"
            class="flex items-center gap-1"
            :class="{ 'sm:ml-auto': !showInfo }"
        >
            <!-- Primeira pagina (opcional, desktop) -->
            <Button
                v-if="showEdges"
                type="button"
                variant="outline"
                size="sm"
                class="hidden sm:inline-flex h-8 w-8 p-0 bg-background"
                :disabled="disabled || paginaAtual <= 1"
                aria-label="Primeira página"
                title="Primeira página"
                @click="irParaPagina(1)"
            >
                <ChevronsLeft class="w-4 h-4" />
            </Button>

            <!-- Pagina anterior -->
            <Button
                type="button"
                variant="outline"
                size="sm"
                class="h-8 px-2.5 gap-1 bg-background text-xs"
                :disabled="disabled || paginaAtual <= 1"
                aria-label="Página anterior"
                @click="irParaPagina(paginaAtual - 1)"
            >
                <ChevronLeft class="w-4 h-4" />
                <span class="hidden md:inline">Anterior</span>
            </Button>

            <!-- Indicador compacto no mobile -->
            <span class="sm:hidden px-2.5 text-xs font-medium text-muted-foreground tabular-nums">
                Página <strong class="text-foreground">{{ paginaAtual }}</strong> de {{ totalPaginas }}
            </span>

            <!-- Numeracao de paginas no desktop -->
            <div class="hidden sm:flex items-center gap-1">
                <template v-for="item in itensPaginacao" :key="item.key">
                    <span
                        v-if="item.type === 'ellipsis'"
                        aria-hidden="true"
                        class="inline-flex h-8 w-8 items-center justify-center text-muted-foreground select-none"
                    >
                        <MoreHorizontal class="w-4 h-4" />
                    </span>

                    <Button
                        v-else
                        type="button"
                        size="sm"
                        :variant="item.value === paginaAtual ? 'default' : 'outline'"
                        :aria-label="`Página ${item.value}`"
                        :aria-current="item.value === paginaAtual ? 'page' : undefined"
                        :disabled="disabled"
                        class="h-8 min-w-8 px-2 text-xs tabular-nums"
                        :class="item.value === paginaAtual ? '' : 'bg-background'"
                        @click="irParaPagina(item.value)"
                    >
                        {{ item.value }}
                    </Button>
                </template>
            </div>

            <!-- Proxima pagina -->
            <Button
                type="button"
                variant="outline"
                size="sm"
                class="h-8 px-2.5 gap-1 bg-background text-xs"
                :disabled="disabled || paginaAtual >= totalPaginas"
                aria-label="Próxima página"
                @click="irParaPagina(paginaAtual + 1)"
            >
                <span class="hidden md:inline">Próxima</span>
                <ChevronRight class="w-4 h-4" />
            </Button>

            <!-- Ultima pagina (opcional, desktop) -->
            <Button
                v-if="showEdges"
                type="button"
                variant="outline"
                size="sm"
                class="hidden sm:inline-flex h-8 w-8 p-0 bg-background"
                :disabled="disabled || paginaAtual >= totalPaginas"
                aria-label="Última página"
                title="Última página"
                @click="irParaPagina(totalPaginas)"
            >
                <ChevronsRight class="w-4 h-4" />
            </Button>
        </div>
    </nav>
</template>