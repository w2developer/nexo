import { diaSemana, horas, RECESSOS_ESCOLARES } from './constants.js';

const MS_POR_DIA = 1000 * 60 * 60 * 24;

export const getDiaAtual = () => {
    const diaIndex = new Date().getDay();
    const mapDias = ['domingo', 'segunda-feira', 'terca-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sabado'];
    const nomeDiaAtual = mapDias[diaIndex];

    const diaExiste = diaSemana.find(d => d.value === nomeDiaAtual);
    return diaExiste ? nomeDiaAtual : null;
};

export const getHoraETurnoAtual = () => {
    const horaAtualJs = new Date().getHours();
    const horaFormatada = `${horaAtualJs.toString().padStart(2, '0')}:00`;
    const horaEncontrada = horas.find(h => h.value === horaFormatada);

    if (horaEncontrada) {
        return { turno: horaEncontrada.turno, hora: horaEncontrada.value };
    } else {
        return { turno: 'manha', hora: '08:00' };
    }
};

// Retorna a data atual no formato YYYY-MM-DD
export const getHojeString = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Converte string ISO para objeto Date local
export const parseData = (dateStr) => {
    if (!dateStr) return null;
    const [ano, mes, dia] = dateStr.split('T')[0].split('-');
    return new Date(ano, mes - 1, dia);
};

// Formata string YYYY-MM-DD para DD/MM/YYYY
export const formatarDataBR = (dateStr) => {
    if (!dateStr) return '---';
    const [ano, mes, dia] = dateStr.split('T')[0].split('-');
    return `${dia}/${mes}/${ano}`;
};

// Calcula dias passados desde uma data ate hoje descontando os recessos escolares anuais
export const calcularDiasAusencia = (dateStr, dataReferencia = new Date()) => {
    if (!dateStr) return null;

    const dataBase = parseData(dateStr);
    if (!dataBase || Number.isNaN(dataBase.getTime())) return null;

    const inicioUtc = Date.UTC(dataBase.getFullYear(), dataBase.getMonth(), dataBase.getDate());
    const fimUtc = Date.UTC(
        dataReferencia.getFullYear(),
        dataReferencia.getMonth(),
        dataReferencia.getDate()
    );

    if (fimUtc <= inicioUtc) return 0;

    const diasCorridos = Math.floor((fimUtc - inicioUtc) / MS_POR_DIA);
    const intervaloInicio = inicioUtc + MS_POR_DIA; // Conta dias apos a data base ate hoje (inclusive)

    const anoInicial = dataBase.getFullYear() - 1;
    const anoFinal = dataReferencia.getFullYear();

    let diasDeRecesso = 0;

    for (const recesso of RECESSOS_ESCOLARES) {
        const { inicio, volta } = recesso;
        const cruzaViradaDeAno =
            volta.mes < inicio.mes || (volta.mes === inicio.mes && volta.dia < inicio.dia);

        for (let ano = anoInicial; ano <= anoFinal; ano++) {
            const recInicioUtc = Date.UTC(ano, inicio.mes - 1, inicio.dia);
            const anoVolta = cruzaViradaDeAno ? ano + 1 : ano;
            const recUltimoDiaUtc = Date.UTC(anoVolta, volta.mes - 1, volta.dia) - MS_POR_DIA;

            if (recUltimoDiaUtc < recInicioUtc) continue;

            const interInicio = Math.max(intervaloInicio, recInicioUtc);
            const interFim = Math.min(fimUtc, recUltimoDiaUtc);

            if (interFim >= interInicio) {
                diasDeRecesso += Math.floor((interFim - interInicio) / MS_POR_DIA) + 1;
            }
        }
    }

    return Math.max(0, diasCorridos - diasDeRecesso);
};

// Verifica se a data informada tem 14 dias ou mais de ausencia (descontando recessos)
export const isDuasSemanasAtras = (dateStr) => {
    const diasAusente = calcularDiasAusencia(dateStr);
    return diasAusente !== null && diasAusente >= 14;
};

// Verifica se a data já passou de hoje
export const isDataVencida = (dateStr) => {
    if (!dateStr) return false;
    const dataFim = parseData(dateStr);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    return dataFim < hoje;
};

// Formata exibição limpa da previsão de término
export const textoPrevisaoTermino = (dateStr) => {
    if (!dateStr) return 'Não definido';
    return formatarDataBR(dateStr);
};

// Calcula a quantidade de dias em atraso após a data final
export const calcularDiasVencidos = (dateStr) => {
    if (!dateStr || !isDataVencida(dateStr)) return 0;
    const fim = parseData(dateStr);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    return Math.floor((hoje - fim) / (1000 * 60 * 60 * 24));
};

// Calcula meses, semanas e dias restantes ou tempo de atraso
export const calcularTempoRestante = (dateStr) => {
    if (!dateStr) return 'Sem previsão definida';

    if (isDataVencida(dateStr)) {
        const diasVencidos = calcularDiasVencidos(dateStr);
        if (diasVencidos <= 0) return 'Vencido';
        return `Vencido há ${diasVencidos} ${diasVencidos === 1 ? 'dia' : 'dias'}`;
    }

    const fim = parseData(dateStr);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    let meses = (fim.getFullYear() - hoje.getFullYear()) * 12 + (fim.getMonth() - hoje.getMonth());
    let tempFim = new Date(hoje.getFullYear(), hoje.getMonth() + meses, hoje.getDate());

    if (tempFim > fim) {
        meses--;
        tempFim = new Date(hoje.getFullYear(), hoje.getMonth() + meses, hoje.getDate());
    }

    const diasRestantes = Math.floor((fim - tempFim) / (1000 * 60 * 60 * 24));
    return `${meses}m, ${Math.floor(diasRestantes / 7)}sem e ${diasRestantes % 7}d`;
};

// Obtém a última data de presença do histórico
export const getUltimaPresenca = (registros) => {
    if (!registros || !Array.isArray(registros) || registros.length === 0) return null;
    const datas = registros.map(r => r.data_presenca).filter(Boolean).sort();
    return datas[datas.length - 1] || null;
};