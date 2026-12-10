<script setup>
    import { computed } from 'vue';
    import { useRouter } from 'vue-router';
    import {
        Sparkles,
        ArrowRight,
        Check,
        Loader2,
        History,
        CheckCircle2
    } from '@lucide/vue';

    import Modal from '@/components/ui/Modal.vue';
    import Button from '@/components/ui/Button.vue';
    import Badge from '@/components/ui/Badge.vue';
    import { useNovidadesSistema } from '@/composables/useNovidadesSistema';

    const router = useRouter();

    const {
        novidadesDoPerfil,
        novidadesNaoLidas,
        totalNaoLidas,
        possuiNaoLidas,
        modalNovidadesAberto,
        modoModal,
        salvandoLeitura,
        alternarModoModal,
        dispensarNaSessao,
        marcarTodasComoLidas
    } = useNovidadesSistema();

    // Garante que fechar pelo X, Esc ou backdrop dispense na sessao sem perder o status de nao lida
    const abertoModel = computed({
        get: () => modalNovidadesAberto.value,
        set: (valor) => {
            if (!valor) {
                dispensarNaSessao();
            } else {
                modalNovidadesAberto.value = true;
            }
        }
    });

    const exibirAbasModo = computed(() => {
        return possuiNaoLidas.value && novidadesDoPerfil.value.length > novidadesNaoLidas.value.length;
    });

    const pacotesExibidos = computed(() => {
        if (modoModal.value === 'nao_lidas' && possuiNaoLidas.value) {
            return novidadesNaoLidas.value;
        }
        return novidadesDoPerfil.value;
    });

    const tituloModal = computed(() => {
        if (modoModal.value === 'nao_lidas' && possuiNaoLidas.value) {
            return 'Novidades no NexoZ';
        }
        return 'Histórico de Atualizações';
    });

    const descricaoModal = computed(() => {
        if (modoModal.value === 'nao_lidas' && possuiNaoLidas.value) {
            return 'Confira o que mudou recentemente no sistema para o seu perfil.';
        }
        return 'Resumo das melhorias e novos recursos publicados no sistema.';
    });

    const obterConfigTipo = (tipo) => {
        if (tipo === 'novo') {
            return {
                label: 'Novo',
                variant: 'outline',
                classes: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
            };
        }
        if (tipo === 'ajuste') {
            return {
                label: 'Ajuste',
                variant: 'outline',
                classes: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
            };
        }
        return {
            label: 'Melhoria',
            variant: 'outline',
            classes: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
        };
    };

    const abrirRotaItem = async (rotaDestino) => {
        if (!rotaDestino) return;

        if (possuiNaoLidas.value) {
            await marcarTodasComoLidas(true);
        } else {
            modalNovidadesAberto.value = false;
        }

        router.push(rotaDestino);
    };
</script>

<template>
    <Modal
        v-model="abertoModel"
        :title="tituloModal"
        :description="descricaoModal"
        size="lg"
    >
        <div class="space-y-4">
            <!-- Alternancia entre pendentes e historico completo (quando houver ambos) -->
            <div
                v-if="exibirAbasModo"
                class="flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 p-1 w-fit"
            >
                <button
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                    :class="
                        modoModal === 'nao_lidas'
                            ? 'bg-background text-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground'
                    "
                    @click="alternarModoModal('nao_lidas')"
                >
                    <Sparkles class="w-3.5 h-3.5" />
                    <span>Não lidas ({{ totalNaoLidas }})</span>
                </button>

                <button
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                    :class="
                        modoModal === 'historico'
                            ? 'bg-background text-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground'
                    "
                    @click="alternarModoModal('historico')"
                >
                    <History class="w-3.5 h-3.5" />
                    <span>Tudo ({{ novidadesDoPerfil.length }})</span>
                </button>
            </div>

            <!-- Estado vazio -->
            <div
                v-if="pacotesExibidos.length === 0"
                class="rounded-xl border border-border bg-muted/20 p-6 text-center space-y-2"
            >
                <CheckCircle2 class="w-7 h-7 mx-auto text-emerald-500" />
                <p class="text-sm font-semibold text-foreground">
                    Nenhuma novidade pendente
                </p>
                <p class="text-xs text-muted-foreground">
                    Você já está por dentro de todas as atualizações do sistema.
                </p>
            </div>

            <!-- Lista de pacotes de atualizacao -->
            <div v-else class="space-y-4">
                <section
                    v-for="pacote in pacotesExibidos"
                    :key="pacote.id"
                    class="rounded-xl border border-border bg-muted/15 overflow-hidden"
                >
                    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-3">
                        <div class="flex items-center gap-2 min-w-0">
                            <h3 class="text-sm font-bold text-foreground truncate">
                                {{ pacote.versao }}
                            </h3>
                            <Badge
                                v-if="!pacote.lida"
                                variant="default"
                                class="text-[10px] px-2 py-0.5"
                            >
                                Nova
                            </Badge>
                        </div>

                        <span class="text-xs font-medium text-muted-foreground tabular-nums">
                            {{ pacote.data }}
                        </span>
                    </div>

                    <div class="p-4 space-y-3.5">
                        <p v-if="pacote.resumo" class="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                            {{ pacote.resumo }}
                        </p>

                        <ul class="space-y-3">
                            <li
                                v-for="(item, indice) in pacote.itens"
                                :key="`${pacote.id}-${indice}`"
                                class="rounded-lg border border-border bg-background p-3.5 space-y-2"
                            >
                                <div class="flex flex-wrap items-center justify-between gap-2">
                                    <div class="flex flex-wrap items-center gap-2 min-w-0">
                                        <Badge
                                            :variant="obterConfigTipo(item.tipo).variant"
                                            :class="obterConfigTipo(item.tipo).classes"
                                            class="text-[11px] shrink-0"
                                        >
                                            {{ obterConfigTipo(item.tipo).label }}
                                        </Badge>
                                        <h4 class="text-sm font-semibold text-foreground">
                                            {{ item.titulo }}
                                        </h4>
                                    </div>
                                </div>

                                <p class="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                                    {{ item.descricao }}
                                </p>

                                <div v-if="item.rotaDestino" class="pt-1">
                                    <button
                                        type="button"
                                        class="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                                        @click="abrirRotaItem(item.rotaDestino)"
                                    >
                                        <span>{{ item.rotuloAcao || 'Abrir tela' }}</span>
                                        <ArrowRight class="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </li>
                        </ul>
                    </div>
                </section>
            </div>
        </div>

        <template #footer>
            <template v-if="possuiNaoLidas">
                <Button
                    type="button"
                    variant="ghost"
                    :disabled="salvandoLeitura"
                    @click="dispensarNaSessao"
                >
                    Ver depois
                </Button>
                <Button
                    type="button"
                    variant="default"
                    :disabled="salvandoLeitura"
                    @click="marcarTodasComoLidas(true)"
                >
                    <Loader2 v-if="salvandoLeitura" class="w-4 h-4 mr-1.5 animate-spin" />
                    <Check v-else class="w-4 h-4 mr-1.5" />
                    {{ salvandoLeitura ? 'Salvando...' : 'Entendi' }}
                </Button>
            </template>

            <Button
                v-else
                type="button"
                variant="default"
                @click="modalNovidadesAberto = false"
            >
                Fechar
            </Button>
        </template>
    </Modal>
</template>