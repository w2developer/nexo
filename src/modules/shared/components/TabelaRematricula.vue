<script setup>
    import {
        MessageSquarePlus,
        CopyPlus,
        MessageSquare
    } from '@lucide/vue';
    import { formatarNome } from '@/utils/formatters';
    import { formatarDataBR } from '@/utils/dateHelpers';

    import Avatar from '@/components/ui/Avatar.vue';
    import Badge from '@/components/ui/Badge.vue';
    import Button from '@/components/ui/Button.vue';
    import Tooltip from '@/components/ui/Tooltip.vue';
    import Table from '@/components/ui/Table.vue';
    import TableHeader from '@/components/ui/TableHeader.vue';
    import TableBody from '@/components/ui/TableBody.vue';
    import TableRow from '@/components/ui/TableRow.vue';
    import TableHead from '@/components/ui/TableHead.vue';
    import TableCell from '@/components/ui/TableCell.vue';

    defineProps({
        itens: {
            type: Array,
            required: true
        }
    });

    const emit = defineEmits(['atender', 'nova-matricula']);

    // Variante padronizada de criterio (vencidos em rosa/vermelho)
    const badgeCriterioVariant = (item) => {
        if (item.vencido) return 'destructive';
        if (item.origem === 'reta_final') return 'warning';
        return 'default';
    };

    // Variante padronizada do status comercial
    const badgeStatus = (status) => {
        const configs = {
            pendente: {
                texto: 'Pendente',
                variant: 'warning'
            },
            em_negociacao: {
                texto: 'Em Negociação',
                variant: 'accent'
            },
            rematriculado: {
                texto: 'Rematriculado',
                variant: 'success'
            },
            nao_rematriculado: {
                texto: 'Não Rematriculado',
                variant: 'destructive'
            }
        };
        return configs[status] || configs.pendente;
    };
</script>

<template>
    <div>
        <!-- Visualizacao Mobile (foco em execucao rapida, sem estouro horizontal) -->
        <div class="md:hidden divide-y divide-border">
            <div
                v-for="item in itens"
                :key="'mob-' + item.aluno.id"
                class="px-3 py-3 flex items-center justify-between gap-2.5 hover:bg-muted/40 transition-colors cursor-pointer"
                @click="emit('atender', item)"
            >
                <div class="flex items-center gap-2.5 min-w-0 flex-1">
                    <Avatar :name="item.aluno.nome" class="w-9 h-9 shrink-0" />
                    <div class="min-w-0 flex-1">
                        <p class="font-semibold text-sm text-foreground leading-snug">
                            {{ formatarNome(item.aluno.nome) }}
                        </p>
                        <p class="text-xs text-muted-foreground leading-snug">
                            {{ item.cursoGatilhoNome }}
                        </p>
                        <div class="flex flex-wrap items-center gap-1.5 mt-1">
                            <Badge
                                :variant="badgeCriterioVariant(item)"
                                class="text-[10px] px-1.5 py-0 tabular-nums"
                            >
                                {{ item.motivoQualificacao }}
                            </Badge>
                            <Badge
                                :variant="badgeStatus(item.status).variant"
                                class="text-[10px] px-1.5 py-0"
                            >
                                {{ badgeStatus(item.status).texto }}
                            </Badge>
                        </div>
                    </div>
                </div>

                <Button
                    size="sm"
                    variant="outline"
                    class="px-2.5 font-semibold shrink-0 transition-colors"
                    :class="
                        item.status === 'pendente'
                            ? 'border-primary/30 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground hover:border-primary'
                            : 'bg-background border-border text-foreground hover:bg-muted'
                    "
                    @click.stop="emit('atender', item)"
                >
                    Atender
                </Button>
            </div>
        </div>

        <!-- Visualizacao Desktop -->
        <div class="hidden md:block">
            <Table>
                <TableHeader class="bg-muted/50">
                    <TableRow>
                        <TableHead class="pl-4">Aluno / Situação Acadêmica</TableHead>
                        <TableHead class="text-center">Critério</TableHead>
                        <TableHead class="text-center">Status Comercial</TableHead>
                        <TableHead class="text-center">Último Atendimento</TableHead>
                        <TableHead class="text-end pr-4">Ações</TableHead>
                    </TableRow>
                </TableHeader>

                <TableBody>
                    <TableRow v-for="item in itens" :key="item.aluno.id">
                        <!-- Aluno e Curso -->
                        <TableCell class="pl-4 py-3">
                            <div class="flex items-center gap-3">
                                <Avatar :name="item.aluno.nome" class="shrink-0" />
                                <div class="flex flex-col min-w-0">
                                    <span class="font-bold text-foreground truncate">
                                        {{ formatarNome(item.aluno.nome) }}
                                    </span>
                                    <span class="text-xs text-muted-foreground truncate">
                                        {{ item.resumoCurso }}
                                    </span>
                                </div>
                            </div>
                        </TableCell>

                        <!-- Criterio -->
                        <TableCell class="text-center">
                            <Badge
                                :variant="badgeCriterioVariant(item)"
                                class="text-[11px] tabular-nums"
                            >
                                {{ item.motivoQualificacao }}
                            </Badge>
                        </TableCell>

                        <!-- Status Comercial -->
                        <TableCell class="text-center">
                            <Badge
                                :variant="badgeStatus(item.status).variant"
                                class="text-[11px]"
                            >
                                {{ badgeStatus(item.status).texto }}
                            </Badge>
                        </TableCell>

                        <!-- Ultimo Atendimento -->
                        <TableCell class="text-center">
                            <button
                                v-if="item.atualizado_em"
                                type="button"
                                @click="emit('atender', item)"
                                class="inline-flex items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-primary cursor-pointer transition-colors tabular-nums"
                                title="Ver histórico de observações"
                            >
                                <MessageSquare class="w-3.5 h-3.5 shrink-0" />
                                <span>
                                    {{ formatarDataBR(item.atualizado_em) }}
                                    ({{ item.historico.length }}x)
                                </span>
                            </button>
                            <span v-else class="text-xs text-muted-foreground italic">
                                Sem atendimento
                            </span>
                        </TableCell>

                        <!-- Acoes -->
                        <TableCell class="pr-4 py-2 text-end">
                            <div class="flex items-center justify-end gap-2">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    class="transition-colors"
                                    :class="
                                        item.status === 'pendente'
                                            ? 'border-primary/30 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground hover:border-primary'
                                            : 'bg-background border-border text-foreground hover:bg-muted'
                                    "
                                    @click="emit('atender', item)"
                                >
                                    <MessageSquarePlus class="w-4 h-4 mr-1.5" />
                                    <span>Atender</span>
                                </Button>

                                <Tooltip content="Criar nova matrícula para este aluno" position="top">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        aria-label="Criar nova matrícula"
                                        class="px-2.5 xl:px-3 bg-background border-border text-foreground hover:bg-muted"
                                        @click="emit('nova-matricula', item.aluno.id)"
                                    >
                                        <CopyPlus class="w-4 h-4 xl:mr-1.5" />
                                        <span class="hidden xl:inline">Matricular</span>
                                    </Button>
                                </Tooltip>
                            </div>
                        </TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </div>
    </div>
</template>