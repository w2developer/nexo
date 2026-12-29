export const turnos = [
    {label: 'Manhã', value: 'manha'},
    {label: 'Tarde', value: 'tarde'},
    // {label: 'Noite', value: 'noite'},
];

export const diaSemana = [
    {label: 'Segunda-feira', value: 'segunda-feira'},
    {label: 'Terça-feira', value: 'terca-feira'},
    {label: 'Quarta-feira', value: 'quarta-feira'},
    {label: 'Quinta-feira', value: 'quinta-feira'},
    {label: 'Sexta-feira', value: 'sexta-feira'},
    {label: 'Sábado', value: 'sabado'},
];

export const horas = [
    {label: '08:00', value: '08:00', turno: 'manha'},
    {label: '09:00', value: '09:00', turno: 'manha'},
    {label: '10:00', value: '10:00', turno: 'manha'},
    {label: '11:00', value: '11:00', turno: 'manha'},
    // {label: '12:00', value: '12:00', turno: 'manha'},
    // {label: '13:00', value: '13:00', turno: 'tarde'},
    {label: '14:00', value: '14:00', turno: 'tarde'},
    {label: '15:00', value: '15:00', turno: 'tarde'},
    {label: '16:00', value: '16:00', turno: 'tarde'},
    {label: '17:00', value: '17:00', turno: 'tarde'},
    // {label: '18:00', value: '18:00', turno: 'tarde'},
    // {label: '19:00', value: '19:00', turno: 'noite'},
    // {label: '20:00', value: '20:00', turno: 'noite'},
    // {label: '21:00', value: '21:00', turno: 'noite'},
    // {label: '22:00', value: '22:00', turno: 'noite'},
    // {label: '23:00', value: '23:00', turno: 'noite'},
];

// Recessos anuais descontados da contagem de alunos faltantes.
// - inicio: primeiro dia sem aula (nao entra na contagem)
// - volta: dia de retorno as aulas (a contagem retoma a partir desta data)
export const RECESSOS_ESCOLARES = [
    {
        nome: 'Recesso de Fim de Ano',
        inicio: { dia: 21, mes: 12 }, // 21/12
        volta: { dia: 4, mes: 1 }     // 04/01
    }
];