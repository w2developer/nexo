<script setup>
    import { computed, onMounted, ref } from 'vue';
    import {
        Sun,
        Moon,
        Type,
        ListOrdered,
        RotateCcw,
        Check,
        Loader2,
        Cloud,
        Palette
    } from '@lucide/vue';

    import { usePreferencias } from '@/composables/usePreferencias';
    import Card from '@/components/ui/Card.vue';
    import CardHeader from '@/components/ui/CardHeader.vue';
    import CardContent from '@/components/ui/CardContent.vue';
    import Switch from '@/components/ui/Switch.vue';
    import Button from '@/components/ui/Button.vue';

    const {
        preferencias,
        carregando,
        salvando,
        carregarPreferencias,
        atualizarPreferencia,
        restaurarPadroes,
        PREFERENCIAS_PADRAO
    } = usePreferencias();

    const tipoUsuario = ref((sessionStorage.getItem('tipo_usuario') || '').toLowerCase());
    const salvoRecentemente = ref(false);
    let temporizadorSalvo = null;

    // Secao de Marcar Presenca visivel apenas para perfis com acesso a chamada
    const possuiAcessoPresenca = computed(() => {
        return tipoUsuario.value === 'professor' || tipoUsuario.value === 'admin';
    });

    const temaSelecionado = computed(() => preferencias.value.tema);

    const nomesMaiusculosModel = computed({
        get: () => preferencias.value.nomes_maiusculos,
        set: (valor) => salvarAlteracao('nomes_maiusculos', valor)
    });

    const reorganizarListaModel = computed({
        get: () => preferencias.value.reorganizar_lista_presenca,
        set: (valor) => salvarAlteracao('reorganizar_lista_presenca', valor)
    });

    const previaNomeAluno = computed(() => {
        const exemplo = 'Maria Oliveira Santos';
        return preferencias.value.nomes_maiusculos ? exemplo.toUpperCase() : exemplo;
    });

    const estaNosPadroes = computed(() => {
        const temaPadrao = preferencias.value.tema === PREFERENCIAS_PADRAO.tema;
        const nomesPadrao =
            preferencias.value.nomes_maiusculos === PREFERENCIAS_PADRAO.nomes_maiusculos;
        const presencaPadrao = !possuiAcessoPresenca.value
            ? true
            : preferencias.value.reorganizar_lista_presenca ===
              PREFERENCIAS_PADRAO.reorganizar_lista_presenca;

        return temaPadrao && nomesPadrao && presencaPadrao;
    });

    const sinalizarSalvo = () => {
        salvoRecentemente.value = true;
        if (temporizadorSalvo) clearTimeout(temporizadorSalvo);
        temporizadorSalvo = setTimeout(() => {
            salvoRecentemente.value = false;
        }, 2500);
    };

    const salvarAlteracao = async (chave, valor) => {
        if (preferencias.value[chave] === valor) return;
        const sucesso = await atualizarPreferencia(chave, valor);
        if (sucesso) {
            sinalizarSalvo();
        }
    };

    const selecionarTema = (novoTema) => {
        if (salvando.value || carregando.value) return;
        salvarAlteracao('tema', novoTema);
    };

    const handleRestaurarPadroes = async () => {
        if (estaNosPadroes.value || salvando.value || carregando.value) return;
        const sucesso = await restaurarPadroes();
        if (sucesso) {
            sinalizarSalvo();
        }
    };

    onMounted(() => {
        tipoUsuario.value = (sessionStorage.getItem('tipo_usuario') || '').toLowerCase();
        carregarPreferencias();
    });
</script>

<template>
    <div class="w-full space-y-6 pb-12">
        <!-- Cabecalho -->
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div class="space-y-1">
                <h1 class="text-2xl font-bold tracking-tight text-foreground">
                    Preferências
                </h1>
                <p class="text-sm text-muted-foreground">
                    Personalize a aparência e o comportamento do sistema para a sua conta.
                </p>
            </div>

            <div class="flex flex-wrap items-center gap-2.5 sm:justify-end">
                <!-- Indicador discreto de sincronizacao -->
                <div
                    class="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground"
                >
                    <Loader2 v-if="carregando || salvando" class="h-3.5 w-3.5 animate-spin text-primary" />
                    <Check v-else-if="salvoRecentemente" class="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <Cloud v-else class="h-3.5 w-3.5 text-muted-foreground" />

                    <span v-if="carregando">Carregando...</span>
                    <span v-else-if="salvando">Salvando...</span>
                    <span v-else-if="salvoRecentemente" class="text-emerald-700 dark:text-emerald-400">
                        Salvo automaticamente
                    </span>
                    <span v-else>Sincronizado na conta</span>
                </div>

                <Button
                    variant="outline"
                    size="sm"
                    :disabled="estaNosPadroes || salvando || carregando"
                    @click="handleRestaurarPadroes"
                    class="gap-1.5"
                >
                    <RotateCcw class="h-3.5 w-3.5" />
                    <span>Restaurar padrões</span>
                </Button>
            </div>
        </div>

        <!-- Secao 1: Aparencia -->
        <Card class="bg-card shadow-xs">
            <CardHeader class="p-5 pb-4 border-b border-border/70">
                <div class="flex items-center gap-2.5">
                    <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                        <Palette class="h-4 w-4" />
                    </div>
                    <div>
                        <h2 class="text-base font-semibold text-foreground leading-tight">
                            Aparência
                        </h2>
                        <p class="text-xs text-muted-foreground mt-0.5">
                            Escolha o tema visual usado ao acessar o NexoZ em qualquer dispositivo.
                        </p>
                    </div>
                </div>
            </CardHeader>

            <CardContent class="p-5">
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div class="space-y-0.5">
                        <p class="text-sm font-medium text-foreground">
                            Tema do sistema
                        </p>
                        <p class="text-xs text-muted-foreground">
                            O modo claro é o padrão do sistema. Sua escolha fica vinculada à sua conta.
                        </p>
                    </div>

                    <div
                        role="radiogroup"
                        aria-label="Tema do sistema"
                        class="grid grid-cols-2 gap-3 w-full sm:w-auto sm:min-w-[300px]"
                    >
                        <button
                            type="button"
                            role="radio"
                            :aria-checked="temaSelecionado === 'light'"
                            :disabled="salvando || carregando"
                            @click="selecionarTema('light')"
                            class="flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                            :class="
                                temaSelecionado === 'light'
                                    ? 'border-primary bg-primary/5 text-foreground ring-1 ring-primary/20'
                                    : 'border-border bg-background text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                            "
                        >
                            <div
                                class="flex h-8 w-8 items-center justify-center rounded-md border shrink-0"
                                :class="
                                    temaSelecionado === 'light'
                                        ? 'border-primary/30 bg-primary/10 text-primary'
                                        : 'border-border bg-muted/50 text-muted-foreground'
                                "
                            >
                                <Sun class="h-4 w-4" />
                            </div>
                            <div class="min-w-0 flex-1">
                                <p class="text-sm font-semibold leading-tight text-foreground">
                                    Claro
                                </p>
                                <p class="text-[11px] text-muted-foreground">
                                    Padrão
                                </p>
                            </div>
                        </button>

                        <button
                            type="button"
                            role="radio"
                            :aria-checked="temaSelecionado === 'dark'"
                            :disabled="salvando || carregando"
                            @click="selecionarTema('dark')"
                            class="flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                            :class="
                                temaSelecionado === 'dark'
                                    ? 'border-primary bg-primary/5 text-foreground ring-1 ring-primary/20'
                                    : 'border-border bg-background text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                            "
                        >
                            <div
                                class="flex h-8 w-8 items-center justify-center rounded-md border shrink-0"
                                :class="
                                    temaSelecionado === 'dark'
                                        ? 'border-primary/30 bg-primary/10 text-primary'
                                        : 'border-border bg-muted/50 text-muted-foreground'
                                "
                            >
                                <Moon class="h-4 w-4" />
                            </div>
                            <div class="min-w-0 flex-1">
                                <p class="text-sm font-semibold leading-tight text-foreground">
                                    Escuro
                                </p>
                                <p class="text-[11px] text-muted-foreground">
                                    Menor brilho
                                </p>
                            </div>
                        </button>
                    </div>
                </div>
            </CardContent>
        </Card>

        <!-- Secao 2: Exibicao de Dados -->
        <Card class="bg-card shadow-xs">
            <CardHeader class="p-5 pb-4 border-b border-border/70">
                <div class="flex items-center gap-2.5">
                    <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                        <Type class="h-4 w-4" />
                    </div>
                    <div>
                        <h2 class="text-base font-semibold text-foreground leading-tight">
                            Exibição de Dados
                        </h2>
                        <p class="text-xs text-muted-foreground mt-0.5">
                            Ajuste como os nomes dos alunos são formatados nas tabelas e telas do painel.
                        </p>
                    </div>
                </div>
            </CardHeader>

            <CardContent class="p-5">
                <div class="flex items-start sm:items-center justify-between gap-4">
                    <div class="space-y-1 min-w-0 flex-1">
                        <label
                            for="pref-nomes-maiusculos"
                            class="block text-sm font-medium text-foreground cursor-pointer"
                        >
                            Nomes em maiúsculo
                        </label>
                        <p class="text-xs text-muted-foreground leading-relaxed">
                            Exibe os nomes de todos os alunos em letras maiúsculas nas listagens, tabelas e cartões do sistema.
                        </p>
                        <p class="text-xs text-muted-foreground pt-1">
                            Prévia:
                            <span class="font-semibold text-foreground ml-1">
                                {{ previaNomeAluno }}
                            </span>
                        </p>
                    </div>

                    <Switch
                        id="pref-nomes-maiusculos"
                        v-model="nomesMaiusculosModel"
                        :disabled="salvando || carregando"
                        class="shrink-0 mt-0.5 sm:mt-0"
                    />
                </div>
            </CardContent>
        </Card>

        <!-- Secao 3: Marcar Presenca (apenas perfis com acesso a chamada) -->
        <Card v-if="possuiAcessoPresenca" class="bg-card shadow-xs">
            <CardHeader class="p-5 pb-4 border-b border-border/70">
                <div class="flex items-center gap-2.5">
                    <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                        <ListOrdered class="h-4 w-4" />
                    </div>
                    <div>
                        <h2 class="text-base font-semibold text-foreground leading-tight">
                            Marcar Presença
                        </h2>
                        <p class="text-xs text-muted-foreground mt-0.5">
                            Defina o comportamento da lista de alunos durante o registro diário de frequência.
                        </p>
                    </div>
                </div>
            </CardHeader>

            <CardContent class="p-5">
                <div class="flex items-start sm:items-center justify-between gap-4">
                    <div class="space-y-1 min-w-0 flex-1">
                        <label
                            for="pref-reorganizar-lista"
                            class="block text-sm font-medium text-foreground cursor-pointer"
                        >
                            Reorganizar lista automaticamente
                        </label>
                        <p class="text-xs text-muted-foreground leading-relaxed">
                            Move os alunos já marcados como presentes para o final da lista, mantendo no topo quem ainda aguarda confirmação.
                        </p>
                    </div>

                    <Switch
                        id="pref-reorganizar-lista"
                        v-model="reorganizarListaModel"
                        :disabled="salvando || carregando"
                        class="shrink-0 mt-0.5 sm:mt-0"
                    />
                </div>
            </CardContent>
        </Card>
    </div>
</template>