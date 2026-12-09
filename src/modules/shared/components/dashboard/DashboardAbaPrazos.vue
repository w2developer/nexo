<script setup>
    import { CheckCircle2, Calendar } from '@lucide/vue';
    import { formatarDataBR } from '@/utils/dateHelpers';
    import { formatarNome } from '@/utils/formatters';

    import Button from '@/components/ui/Button.vue';
    import Badge from '@/components/ui/Badge.vue';
    import Avatar from '@/components/ui/Avatar.vue';
    import Tooltip from '@/components/ui/Tooltip.vue';
    import Table from '@/components/ui/Table.vue';
    import TableHeader from '@/components/ui/TableHeader.vue';
    import TableHead from '@/components/ui/TableHead.vue';
    import TableBody from '@/components/ui/TableBody.vue';
    import TableRow from '@/components/ui/TableRow.vue';
    import TableCell from '@/components/ui/TableCell.vue';

    defineProps({
        itens: {
            type: Array,
            required: true
        }
    });

    const emit = defineEmits(['concluir', 'editar-aluno']);
</script>

<template>
    <Table>
        <TableHeader class="bg-muted/50">
            <TableRow>
                <TableHead class="pl-4">Aluno / Curso</TableHead>
                <TableHead class="text-center hidden sm:table-cell">Data de Término</TableHead>
                <TableHead class="text-center">Prazo Restante</TableHead>
                <TableHead class="text-end pr-4">Ações</TableHead>
            </TableRow>
        </TableHeader>
        <TableBody>
            <TableRow v-for="item in itens" :key="item.id">
                <TableCell class="pl-4 py-3">
                    <div class="flex items-center gap-3">
                        <Avatar :name="item.aluno?.nome" class="shrink-0" />
                        <div class="flex flex-col min-w-0">
                            <span class="font-bold text-foreground truncate">
                                {{ formatarNome(item.aluno?.nome) }}
                            </span>
                            <span class="text-xs text-muted-foreground truncate">
                                {{ item.curso?.nome }}
                            </span>
                            <span
                                class="sm:hidden text-[11px] mt-0.5 tabular-nums"
                                :class="
                                    item.diasRestantes < 0
                                        ? 'font-medium text-rose-600 dark:text-rose-400'
                                        : 'text-muted-foreground'
                                "
                            >
                                Término: {{ formatarDataBR(item.data_fim) }}
                            </span>
                        </div>
                    </div>
                </TableCell>

                <TableCell
                    class="text-center hidden sm:table-cell text-sm tabular-nums"
                    :class="
                        item.diasRestantes < 0
                            ? 'font-medium text-rose-600 dark:text-rose-400'
                            : 'text-muted-foreground'
                    "
                >
                    {{ formatarDataBR(item.data_fim) }}
                </TableCell>

                <TableCell class="text-center">
                    <Badge
                        v-if="item.diasRestantes < 0"
                        variant="destructive"
                        class="text-[11px] tabular-nums"
                    >
                        Vencido há {{ Math.abs(item.diasRestantes) }}
                        {{ Math.abs(item.diasRestantes) === 1 ? 'dia' : 'dias' }}
                    </Badge>
                    <Badge
                        v-else-if="item.diasRestantes === 0"
                        variant="warning"
                        class="text-[11px]"
                    >
                        Termina hoje
                    </Badge>
                    <Badge
                        v-else
                        variant="warning"
                        class="text-[11px] tabular-nums"
                    >
                        Faltam {{ item.diasRestantes }}
                        {{ item.diasRestantes === 1 ? 'dia' : 'dias' }}
                    </Badge>
                </TableCell>

                <TableCell class="pr-4 py-2 text-end">
                    <div class="flex items-center justify-end gap-2">
                        <Tooltip content="Concluir matrícula" position="top">
                            <Button
                                size="sm"
                                variant="outline"
                                aria-label="Concluir matrícula"
                                class="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-colors"
                                @click="emit('concluir', item)"
                            >
                                <CheckCircle2 class="w-3.5 h-3.5 sm:mr-1.5" />
                                <span class="hidden sm:inline">Concluir</span>
                            </Button>
                        </Tooltip>

                        <Tooltip content="Prorrogar prazo ou editar matrícula" position="top">
                            <Button
                                size="sm"
                                variant="outline"
                                aria-label="Prorrogar prazo ou editar matrícula"
                                class="px-2.5 bg-background border-border text-foreground hover:bg-muted"
                                @click="emit('editar-aluno', item)"
                            >
                                <Calendar class="w-4 h-4" />
                            </Button>
                        </Tooltip>
                    </div>
                </TableCell>
            </TableRow>
        </TableBody>
    </Table>
</template>