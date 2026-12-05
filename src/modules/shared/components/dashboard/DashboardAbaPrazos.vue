<script setup>
    import { CheckCircle2, Calendar } from '@lucide/vue';
    import { formatarDataBR } from '@/utils/dateHelpers';
    import { formatarNome } from '@/utils/formatters';

    import Button from '@/components/ui/Button.vue';
    import Badge from '@/components/ui/Badge.vue';
    import Avatar from '@/components/ui/Avatar.vue';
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
                        <Avatar :name="item.aluno?.nome" />
                        <div class="flex flex-col min-w-0">
                            <span class="font-bold text-foreground truncate">
                                {{ formatarNome(item.aluno?.nome) }}
                            </span>
                            <span class="text-xs text-muted-foreground truncate">
                                {{ item.curso?.nome }}
                            </span>
                        </div>
                    </div>
                </TableCell>

                <TableCell class="text-center hidden sm:table-cell text-sm text-muted-foreground tabular-nums">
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
                        <Button
                            size="sm"
                            variant="default"
                            class="bg-emerald-600 hover:bg-emerald-700 text-white"
                            @click="emit('concluir', item)"
                        >
                            <CheckCircle2 class="w-3.5 h-3.5 sm:mr-1.5" />
                            <span class="hidden sm:inline">Concluir</span>
                        </Button>

                        <Button
                            size="sm"
                            variant="outline"
                            class="px-2.5 bg-background border-border text-foreground hover:bg-muted"
                            @click="emit('editar-aluno', item)"
                            title="Prorrogar prazo ou editar matrícula"
                        >
                            <Calendar class="w-4 h-4" />
                        </Button>
                    </div>
                </TableCell>
            </TableRow>
        </TableBody>
    </Table>
</template>