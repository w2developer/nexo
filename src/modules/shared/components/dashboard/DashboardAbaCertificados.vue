<script setup>
    import { formatarDataBR } from '@/utils/dateHelpers';
    import { formatarNome } from '@/utils/formatters';

    import Avatar from '@/components/ui/Avatar.vue';
    import Table from '@/components/ui/Table.vue';
    import TableHeader from '@/components/ui/TableHeader.vue';
    import TableHead from '@/components/ui/TableHead.vue';
    import TableBody from '@/components/ui/TableBody.vue';
    import TableRow from '@/components/ui/TableRow.vue';
    import TableCell from '@/components/ui/TableCell.vue';
    import SeletorStatusCertificado from '@/modules/shared/components/SeletorStatusCertificado.vue';

    defineProps({
        itens: {
            type: Array,
            required: true
        }
    });

    const emit = defineEmits(['alterar-certificado']);
</script>

<template>
    <div>
        <!-- Visualizacao Mobile (foco em execucao rapida, sem rolagem horizontal) -->
        <div class="md:hidden divide-y divide-border">
            <div
                v-for="item in itens"
                :key="'mob-' + item.id"
                class="px-3 py-3 flex items-center justify-between gap-2.5 hover:bg-muted/40 transition-colors"
            >
                <div class="flex items-start gap-2.5 min-w-0 flex-1">
                    <Avatar :name="item.aluno?.nome" class="w-9 h-9 shrink-0 mt-0.5" />

                    <div class="min-w-0 flex-1">
                        <p class="font-semibold text-sm text-foreground leading-snug">
                            {{ formatarNome(item.aluno?.nome) }}
                        </p>
                        <p class="text-xs text-muted-foreground leading-snug">
                            {{ item.curso?.nome }}
                        </p>
                        <p
                            v-if="item.data_conclusao"
                            class="text-[11px] text-muted-foreground mt-1 tabular-nums"
                        >
                            {{ formatarDataBR(item.data_conclusao) }}
                        </p>
                    </div>
                </div>

                <div class="shrink-0">
                    <SeletorStatusCertificado
                        :status="item.situacao_certificado"
                        mostrar-dica-concluir-fila
                        @alterar="(novoStatus) => emit('alterar-certificado', { matriculaId: item.id, novoStatus })"
                    />
                </div>
            </div>
        </div>

        <!-- Visualizacao Desktop -->
        <div class="hidden md:block">
            <Table>
                <TableHeader class="bg-muted/50">
                    <TableRow>
                        <TableHead class="pl-4">Aluno / Curso</TableHead>
                        <TableHead class="text-center">Data de Conclusão</TableHead>
                        <TableHead class="text-end pr-4">Certificado</TableHead>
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
                                </div>
                            </div>
                        </TableCell>

                        <TableCell class="text-center text-sm text-muted-foreground tabular-nums">
                            {{ formatarDataBR(item.data_conclusao) }}
                        </TableCell>

                        <TableCell class="pr-4 py-2 text-end">
                            <div class="flex justify-end">
                                <SeletorStatusCertificado
                                    :status="item.situacao_certificado"
                                    mostrar-dica-concluir-fila
                                    @alterar="(novoStatus) => emit('alterar-certificado', { matriculaId: item.id, novoStatus })"
                                />
                            </div>
                        </TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </div>
    </div>
</template>