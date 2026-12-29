// Dados de demonstração. Pessoas, empresas e vagas são inventadas.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { randomBytes, randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { Banco } from './banco.ts'
import { cifrarSenha } from './seguranca.ts'
import { normalizar, type Area, type Contrato, type Aura, type Modelo, type Periodo, type TipoPost } from '../shared/dominio.ts'

const HORA = 3_600_000
const DIA = 24 * HORA
const PASTA = resolve(import.meta.dirname, '../demo')

interface Gente {
  handle: string; nome: string; cargo: string; cidade: string; uf: string; area: Area; aura: Aura; bio: string
  aberto?: boolean; interesses?: Area[]; habilidades?: string[]
  experiencias?: [titulo: string, lugar: string, inicio: string, fim: string | null, empresa?: string][]
}

const PESSOAS: Gente[] = [
  { handle: 'lucassilva.dev', nome: 'Lucas Silva', cargo: 'Dev front-end', cidade: 'Campinas', uf: 'SP', area: 'Tecnologia', aura: 'azul', aberto: true,
    bio: 'Aprendi React fazendo player de música, porque era o que eu mais usava. Procuro meu primeiro time.',
    interesses: ['Tecnologia', 'Design', 'Marketing'], habilidades: ['React', 'JavaScript', 'CSS', 'Git', 'Figma'],
    experiencias: [['Freelancer de sites', 'Comércios do bairro', '2025-08', null], ['Atendente de loja', 'Loja de instrumentos', '2023-03', '2025-07']] },
  { handle: 'ana.souza', nome: 'Ana Souza', cargo: 'Estudante de Sistemas', cidade: 'Salvador', uf: 'BA', area: 'Tecnologia', aura: 'ciano', aberto: true,
    bio: 'Quarto semestre de Sistemas de Informação. Monitora de lógica e quem conserta o wi-fi de casa.',
    interesses: ['Tecnologia', 'Educação'], habilidades: ['Lógica', 'Python', 'JavaScript', 'Git', 'Atendimento'],
    experiencias: [['Monitora de lógica de programação', 'Faculdade', '2026-02', null]] },
  { handle: 'mel.ribeiro', nome: 'Mel Ribeiro', cargo: 'Designer UI/UX', cidade: 'Curitiba', uf: 'PR', area: 'Design', aura: 'rosa', aberto: true,
    bio: 'Interface colorida, botão que parece botão e portfólio que dá para ler em 30 segundos.',
    interesses: ['Design', 'Marketing', 'Tecnologia'], habilidades: ['Figma', 'UI', 'Pesquisa com usuário', 'Identidade visual', 'Protótipo'],
    experiencias: [['Designer UI', 'Agência em Curitiba', '2024-01', null], ['Estágio em design', 'Editora de livro didático', '2022-06', '2023-12']] },
  { handle: 'rodrigo.mkt', nome: 'Rodrigo Mendes', cargo: 'Loja virtual e tráfego', cidade: 'Fortaleza', uf: 'CE', area: 'Marketing', aura: 'verde',
    bio: 'Monto loja virtual para marca pequena e passo freela quando aperta. Pago no dia combinado.',
    interesses: ['Marketing', 'Design', 'Moda', 'Tecnologia'], habilidades: ['Shopify', 'Tráfego pago', 'E-commerce', 'Fotografia de produto'],
    experiencias: [['Consultor de loja virtual', 'Autônomo', '2021-04', null]] },
  { handle: 'felipe.codes', nome: 'Felipe Nunes', cargo: 'Dev back-end remoto', cidade: 'João Pessoa', uf: 'PB', area: 'Tecnologia', aura: 'laranja',
    bio: 'Trabalho de casa há quatro anos. O gato participa de todas as reuniões, sem câmera desligada.',
    interesses: ['Tecnologia', 'Educação'], habilidades: ['Node.js', 'API REST', 'PostgreSQL', 'Git', 'Testes'],
    experiencias: [['Dev back-end', 'Startup de logística', '2022-09', null]] },
  { handle: 'taina.solda', nome: 'Tainá Rocha', cargo: 'Soldadora TIG', cidade: 'Camaçari', uf: 'BA', area: 'Indústria', aura: 'laranja', aberto: true,
    bio: 'Nove anos de solda. Comecei no portão do meu tio e hoje faço tubulação de inox que passa no raio-X de primeira.',
    interesses: ['Indústria', 'Construção', 'Elétrica'], habilidades: ['Solda TIG', 'Aço inox', 'Leitura de desenho técnico', 'NR-34', 'Tubulação'],
    experiencias: [['Soldadora de tubulação', 'Montagem industrial, polo de Camaçari', '2021-03', '2026-10'], ['Auxiliar de serralheria', 'Serralheria do Tio Nal', '2017-02', '2021-02']] },
  { handle: 'cida.moraes', nome: 'Cida Moraes', cargo: 'Confeiteira', cidade: 'Contagem', uf: 'MG', area: 'Gastronomia', aura: 'rosa', aberto: true,
    bio: 'Bolo de casamento, bolo de boteco e brigadeiro que não derrete no carro. Faço prova de sabor às quartas.',
    interesses: ['Gastronomia', 'Vendas'], habilidades: ['Confeitaria', 'Bolo de andar', 'Chantininho', 'Controle de custo', 'Boas práticas'],
    experiencias: [['Confeiteira por conta própria', 'Cozinha de casa', '2019-05', null], ['Auxiliar de cozinha', 'Restaurante de quilo', '2014-08', '2019-04']] },
  { handle: 'jonas.eletrica', nome: 'Jonas Ferreira', cargo: 'Eletricista predial', cidade: 'Recife', uf: 'PE', area: 'Elétrica', aura: 'amarelo', aberto: true,
    bio: 'Quadro organizado é quadro seguro. Mostro o antes e o depois, inclusive quando o antes dá vergonha.',
    interesses: ['Elétrica', 'Construção'], habilidades: ['Quadro elétrico', 'NR-10', 'NR-35', 'Energia solar', 'Aterramento'],
    experiencias: [['Eletricista predial', 'Autônomo', '2018-01', null], ['Oficial de manutenção', 'Condomínio em Boa Viagem', '2015-06', '2017-12']] },
  { handle: 'rafa.kimura', nome: 'Rafael Kimura', cargo: 'Dev front-end', cidade: 'Londrina', uf: 'PR', area: 'Tecnologia', aura: 'azul',
    bio: 'Interface acessível e rápida em celular velho. Era professor de matemática, virei dev aos 31.',
    interesses: ['Tecnologia', 'Design', 'Educação'], habilidades: ['React', 'TypeScript', 'Acessibilidade', 'CSS', 'Testes'],
    experiencias: [['Dev front-end pleno', 'Agência em Londrina', '2023-02', null], ['Professor de matemática', 'Rede estadual do Paraná', '2016-02', '2022-12']] },
  { handle: 'well.naregua', nome: 'Wellington Paiva', cargo: 'Barbeiro', cidade: 'São Gonçalo', uf: 'RJ', area: 'Beleza', aura: 'vermelho',
    bio: 'Degradê, navalha e conversa boa. Cadeira 2 do salão da praça, de terça a sábado.',
    interesses: ['Beleza', 'Moda'], habilidades: ['Degradê', 'Navalha', 'Barba', 'Corte infantil'],
    experiencias: [['Barbeiro', 'Barbearia da Praça', '2020-09', null]] },
  { handle: 'marli.costura', nome: 'Marli Schneider', cargo: 'Costureira e modelista', cidade: 'Blumenau', uf: 'SC', area: 'Moda', aura: 'ciano', aberto: true,
    bio: '32 anos de máquina. Faço o molde, corto e costuro. Ensino quem quiser aprender sem pressa.',
    interesses: ['Moda', 'Design', 'Educação'], habilidades: ['Costura reta', 'Overloque', 'Modelagem', 'Malha', 'Peça-piloto'],
    experiencias: [['Costureira de peça-piloto', 'Confecção no Vale do Itajaí', '2009-03', '2026-08'], ['Costureira de facção', 'Oficina em Gaspar', '1994-02', '2009-02']] },
  { handle: 'igor.naestrada', nome: 'Igor Batista', cargo: 'Motorista carreteiro', cidade: 'Uberlândia', uf: 'MG', area: 'Logística', aura: 'verde',
    bio: 'Categoria E, curso de carga perigosa e café na garrafa. Mostro a estrada como ela é.',
    interesses: ['Logística'], habilidades: ['CNH E', 'MOPP', 'Direção defensiva', 'Amarração de carga'],
    experiencias: [['Motorista carreteiro', 'Rota Norte', '2026-09', null, 'rotanorte'], ['Motorista de truck', 'Transportadora regional', '2016-04', '2026-08']] },
  { handle: 'bruna.enf', nome: 'Bruna Lacerda', cargo: 'Técnica de enfermagem', cidade: 'Goiânia', uf: 'GO', area: 'Saúde', aura: 'ciano', aberto: true,
    bio: 'Plantão de 12 por 36 há seis anos. Paciente calmo começa com quem explica o que vai fazer.',
    interesses: ['Saúde', 'Educação'], habilidades: ['Punção venosa', 'Triagem', 'Sala de vacina', 'COREN ativo'],
    experiencias: [['Técnica de enfermagem', 'Hospital regional', '2020-06', null], ['Estágio em sala de vacina', 'Posto de saúde', '2019-07', '2020-01']] },
  { handle: 'davi.barista', nome: 'Davi Nogueira', cargo: 'Barista', cidade: 'Belém', uf: 'PA', area: 'Gastronomia', aura: 'amarelo', aberto: true,
    bio: 'Café coado, espresso e cupuaçu no lugar da calda de caramelo. Topo mudar de cidade.',
    interesses: ['Gastronomia'], habilidades: ['Espresso', 'Latte art', 'Atendimento', 'Boas práticas'],
    experiencias: [['Barista', 'Cafeteria na Cidade Velha', '2022-11', null]] },
  { handle: 'neide.alves', nome: 'Neide Alves', cargo: 'Recrutadora', cidade: 'Belo Horizonte', uf: 'MG', area: 'Administração', aura: 'rosa',
    bio: 'Vinte anos entrevistando. Hoje ajudo pequena empresa a contratar sem enrolar ninguém.',
    interesses: ['Administração', 'Gastronomia', 'Vendas'], habilidades: ['Entrevista', 'Recrutamento', 'CLT'], experiencias: [['Recrutadora independente', 'Autônoma', '2022-01', null]] },
  { handle: 'caio.prestes', nome: 'Caio Prestes', cargo: 'Estudante de mecânica', cidade: 'Itajaí', uf: 'SC', area: 'Indústria', aura: 'azul', aberto: true,
    bio: 'Terceiro módulo do técnico. Procuro o primeiro registro na carteira.',
    interesses: ['Indústria', 'Tecnologia'], habilidades: ['Desenho mecânico', 'Metrologia', 'Solda MIG'], experiencias: [] },
  { handle: 'lorena.dutra', nome: 'Lorena Dutra', cargo: 'Designer de produto', cidade: 'Fortaleza', uf: 'CE', area: 'Design', aura: 'verde',
    bio: 'Desenho tela que minha avó consegue usar. Ela testa todas.',
    interesses: ['Design', 'Tecnologia'], habilidades: ['Figma', 'Pesquisa com usuário', 'Acessibilidade'], experiencias: [['Designer de produto', 'Startup de saúde', '2021-05', null]] },
  { handle: 'seu.antonio', nome: 'Antônio Brandão', cargo: 'Marceneiro', cidade: 'Joinville', uf: 'SC', area: 'Construção', aura: 'vermelho',
    bio: 'Marceneiro desde 1977. Aposentei, mas a serra não deixou.',
    interesses: ['Construção', 'Indústria'], habilidades: ['Encaixe', 'Restauro', 'Móvel sob medida'], experiencias: [['Marceneiro', 'Oficina própria', '1985-01', null]] },
]

const EMPRESAS: Gente[] = [
  { handle: 'growtech', nome: 'GrowTech', cargo: 'Startup de gestão para escolas', cidade: 'São Paulo', uf: 'SP', area: 'Tecnologia', aura: 'azul',
    bio: 'Vinte e duas pessoas, três cachorros e um sistema que tira o caderno de chamada da mão do professor.' },
  { handle: 'nextech', nome: 'Nextech', cargo: 'Aplicativos para clínicas', cidade: 'Belo Horizonte', uf: 'MG', area: 'Design', aura: 'ciano',
    bio: 'A gente desenha app de marcar consulta que funciona até para quem odeia aplicativo.' },
  { handle: 'fornobento', nome: 'Forno Bento', cargo: 'Padaria de fermentação natural', cidade: 'Belo Horizonte', uf: 'MG', area: 'Gastronomia', aura: 'laranja',
    bio: 'Três lojas, 41 pessoas e um forno que não apaga desde 2015. A primeira fornada sai às 5h20.' },
  { handle: 'voltaraenergia', nome: 'Voltara', cargo: 'Instalação de energia solar', cidade: 'Recife', uf: 'PE', area: 'Elétrica', aura: 'amarelo',
    bio: 'Colocamos placa em casa, padaria e escola. Equipe própria, com treinamento de altura pago por nós.' },
  { handle: 'cascoestaleiro', nome: 'Casco Estaleiro', cargo: 'Construção e reparo naval', cidade: 'Itajaí', uf: 'SC', area: 'Indústria', aura: 'azul',
    bio: 'Barco de pesca, rebocador e balsa. Quem solda aqui vê o próprio trabalho sair boiando.' },
  { handle: 'pilhasoftware', nome: 'Pilha', cargo: 'Software para comércio pequeno', cidade: 'Florianópolis', uf: 'SC', area: 'Tecnologia', aura: 'lima',
    bio: 'Fazemos o sistema que a mercearia usa para vender, repor e fechar o caixa. Time de 14, todo remoto.' },
  { handle: 'rotanorte', nome: 'Rota Norte', cargo: 'Transporte e armazenagem', cidade: 'Goiânia', uf: 'GO', area: 'Logística', aura: 'verde',
    bio: 'Do Centro-Oeste até Belém, com parada paga e escala que respeita o descanso.' },
  { handle: 'clinicatamarindo', nome: 'Clínica Tamarindo', cargo: 'Saúde da família', cidade: 'Goiânia', uf: 'GO', area: 'Saúde', aura: 'vermelho',
    bio: 'Clínica de bairro com oito consultórios. A recepção sabe o nome de quem entra.' },
]

interface VagaSemente {
  chave: string; empresa: string; titulo: string; area: Area; cidade: string; uf: string; modelo: Modelo; contrato: Contrato
  min: number; max: number; periodo?: Periodo; prazo: number; vagas?: number; dias: number
  descricao: string; requisitos: string[]; beneficios: string[]; habilidades: string[]
}
const VAGAS: VagaSemente[] = [
  { chave: 'estagio-front', empresa: 'growtech', titulo: 'Estágio em desenvolvimento web', area: 'Tecnologia', cidade: 'São Paulo', uf: 'SP', modelo: 'Híbrido', contrato: 'Estágio', min: 2000, max: 2400, prazo: 4, vagas: 3, dias: 1,
    descricao: 'Você entra num time de cinco pessoas e coloca código no ar na segunda semana, com alguém revisando junto. São seis horas por dia, duas vezes por semana no escritório da Vila Mariana.',
    requisitos: ['Estar na faculdade ou no técnico', 'Já ter feito qualquer projeto em React ou JavaScript', 'Mostrar esse projeto num vídeo'],
    beneficios: ['Notebook da empresa', 'Vale-refeição de R$ 35 por dia', 'Mentoria toda sexta', '4 dos últimos 5 estagiários ficaram'],
    habilidades: ['React', 'JavaScript', 'CSS', 'Git'] },
  { chave: 'estagio-ux', empresa: 'nextech', titulo: 'Estágio em UX/UI', area: 'Design', cidade: 'Belo Horizonte', uf: 'MG', modelo: 'Remoto', contrato: 'Estágio', min: 1800, max: 1800, prazo: 5, vagas: 1, dias: 2,
    descricao: 'Você acompanha as entrevistas com pacientes e recepcionistas e transforma o que ouviu em tela no Figma. Seis horas por dia, de casa, com encontro presencial uma vez por mês.',
    requisitos: ['Estar na faculdade ou em curso de design', 'Um projeto no Figma para contar a história dele'],
    beneficios: ['Auxílio internet de R$ 120', 'Licença do Figma', 'Curso à escolha a cada semestre'],
    habilidades: ['Figma', 'UI', 'Pesquisa com usuário'] },
  { chave: 'solda', empresa: 'cascoestaleiro', titulo: 'Soldador(a) naval', area: 'Indústria', cidade: 'Itajaí', uf: 'SC', modelo: 'Presencial', contrato: 'CLT', min: 4200, max: 5600, prazo: 5, vagas: 6, dias: 3,
    descricao: 'Solda de casco e tubulação em rebocadores de 24 metros. O turno vai das 7h às 16h48, com sexta mais curta. A primeira semana é acompanhando a equipe da Dona Ivete, que solda aqui há 19 anos.',
    requisitos: ['Experiência com TIG ou eletrodo', 'NR-34 em dia, ou a gente paga a reciclagem', 'Fazer um corpo de prova no dia do teste'],
    beneficios: ['Vale-alimentação de R$ 780', 'Ajuda de mudança para quem vem de fora', 'EPI trocado sem burocracia', 'Plano de saúde'],
    habilidades: ['Solda TIG', 'Tubulação', 'NR-34', 'Leitura de desenho técnico'] },
  { chave: 'confeitaria', empresa: 'fornobento', titulo: 'Confeiteiro(a) de vitrine', area: 'Gastronomia', cidade: 'Belo Horizonte', uf: 'MG', modelo: 'Presencial', contrato: 'CLT', min: 2600, max: 3300, prazo: 4, vagas: 2, dias: 2,
    descricao: 'Você cuida da vitrine de doces da loja da Savassi: bolos do dia, tortas e encomendas de até três andares. Entrada às 5h, saída às 13h20. Domingo é dia de escala, um sim e dois não.',
    requisitos: ['Montar e cobrir bolo de andar', 'Ficha técnica e controle de sobra', 'Curso de boas práticas'],
    beneficios: ['Pão de graça todo dia', 'Vale-transporte e condução para a madrugada', 'Participação nas encomendas'],
    habilidades: ['Confeitaria', 'Bolo de andar', 'Boas práticas', 'Controle de custo'] },
  { chave: 'solar', empresa: 'voltaraenergia', titulo: 'Instalador(a) de painel solar', area: 'Elétrica', cidade: 'Recife', uf: 'PE', modelo: 'Presencial', contrato: 'CLT', min: 2900, max: 3800, prazo: 3, vagas: 4, dias: 5,
    descricao: 'Instalação em telhado de casa e comércio na região metropolitana. Equipe de três, carro da empresa e trabalho parado quando chove. Quem nunca mexeu com solar passa duas semanas no nosso telhado de treino.',
    requisitos: ['NR-10 e NR-35', 'CNH B', 'Não ter problema com altura'],
    beneficios: ['Periculosidade de 30%', 'Protetor solar e uniforme com manga UV', 'Almoço pago'],
    habilidades: ['NR-10', 'NR-35', 'Energia solar', 'Quadro elétrico'] },
  { chave: 'front', empresa: 'pilhasoftware', titulo: 'Dev front-end pleno', area: 'Tecnologia', cidade: 'Florianópolis', uf: 'SC', modelo: 'Remoto', contrato: 'PJ', min: 9000, max: 12500, prazo: 6, dias: 4,
    descricao: 'Nosso sistema roda em tablet barato no balcão da mercearia. Você vai deixar a tela de venda mais rápida e mais fácil para quem atende com fila. Uma reunião fixa por semana, o resto é por escrito.',
    requisitos: ['React e TypeScript no dia a dia', 'Já ter melhorado o desempenho de uma tela real', 'Escrever bem em português'],
    beneficios: ['30 dias de descanso pagos por ano', 'Verba para cadeira e mesa', 'Visita a clientes com tudo pago'],
    habilidades: ['React', 'TypeScript', 'Acessibilidade', 'Testes'] },
  { chave: 'carreta', empresa: 'rotanorte', titulo: 'Motorista carreteiro(a)', area: 'Logística', cidade: 'Goiânia', uf: 'GO', modelo: 'Presencial', contrato: 'CLT', min: 4800, max: 6200, prazo: 7, vagas: 8, dias: 6,
    descricao: 'Rota Goiânia a Belém, com carga seca e amarração conferida. São 11 dias de viagem e 4 em casa. O caminhão é de 2024 e o tempo parado na doca conta como hora trabalhada.',
    requisitos: ['CNH E com EAR', 'Exame toxicológico em dia', 'Experiência com carga amarrada'],
    beneficios: ['Diária de R$ 95 livre', 'Ponto de parada conveniado', 'Seguro de vida'],
    habilidades: ['CNH E', 'Direção defensiva', 'Amarração de carga'] },
  { chave: 'tecnica', empresa: 'clinicatamarindo', titulo: 'Técnico(a) de enfermagem', area: 'Saúde', cidade: 'Goiânia', uf: 'GO', modelo: 'Presencial', contrato: 'CLT', min: 3325, max: 3900, prazo: 5, vagas: 2, dias: 8,
    descricao: 'Sala de vacina e coleta de segunda a sexta, das 7h às 16h. Sem plantão noturno. A agenda deixa 15 minutos por pessoa, porque explicar também faz parte do cuidado.',
    requisitos: ['COREN ativo', 'Prática com punção venosa', 'Paciência com criança'],
    beneficios: ['Plano de saúde sem desconto', 'Vale-refeição de R$ 32 por dia', 'Curso anual pago'],
    habilidades: ['Punção venosa', 'Sala de vacina', 'Triagem', 'COREN ativo'] },
  { chave: 'padeiro', empresa: 'fornobento', titulo: 'Ajudante de padaria', area: 'Gastronomia', cidade: 'Belo Horizonte', uf: 'MG', modelo: 'Presencial', contrato: 'Jovem Aprendiz', min: 1100, max: 1100, prazo: 4, vagas: 3, dias: 1,
    descricao: 'Primeiro emprego de verdade: pesar farinha, modelar pão e aprender o ponto da massa pela mão. Quatro horas por dia, com curso teórico às sextas.',
    requisitos: ['Ter entre 18 e 23 anos', 'Estar estudando ou ter terminado o ensino médio'],
    beneficios: ['Vale-transporte', 'Café da manhã com a equipe', 'Chance real de efetivação: 5 dos últimos 7 ficaram'],
    habilidades: ['Boas práticas', 'Atendimento'] },
  { chave: 'suporte', empresa: 'pilhasoftware', titulo: 'Atendimento a clientes, meio período', area: 'Vendas', cidade: 'Florianópolis', uf: 'SC', modelo: 'Remoto', contrato: 'Estágio', min: 1600, max: 1600, prazo: 5, dias: 7,
    descricao: 'Você responde o comerciante que travou no fechamento do caixa. Seis horas por dia, de casa, com alguém do time sempre por perto no chat.',
    requisitos: ['Estar na faculdade ou no técnico', 'Escrever com calma e clareza', 'Internet estável'],
    beneficios: ['Computador emprestado', 'Auxílio internet de R$ 120'],
    habilidades: ['Atendimento', 'Testes'] },
]

interface PostSemente { video: string; autor: string; tipo: TipoPost; gancho: string; legenda: string; tags: string[]; area: Area; vaga?: string; horas: number; views: number; retencao: number; valor?: number }
const POSTS: PostSemente[] = [
  { video: 'lucas-player', autor: 'lucassilva.dev', tipo: 'oficio', area: 'Tecnologia', horas: 70, views: 684, retencao: 0.58, tags: ['React', 'JavaScript'],
    gancho: 'Meu primeiro projeto em React', legenda: 'Player de música do zero, com barra que arrasta e equalizador que mexe de verdade. Levei três semanas e aprendi mais que no curso.' },
  { video: 'growtech-vaga', autor: 'growtech', tipo: 'vaga', vaga: 'estagio-front', area: 'Tecnologia', horas: 58, views: 536, retencao: 0.55, tags: ['React', 'JavaScript'],
    gancho: 'Essa cadeira pode ser sua', legenda: 'Três vagas de estágio em desenvolvimento web. Você coloca código no ar na segunda semana, com gente do lado para ajudar.' },
  { video: 'mel-portfolio', autor: 'mel.ribeiro', tipo: 'dica', area: 'Design', horas: 8, views: 1472, retencao: 0.76, tags: ['Figma', 'UI'],
    gancho: 'Portfólio em 8 blocos', legenda: 'Capa, problema, processo, resultado. Quem contrata olha o seu por uns 30 segundos, então a melhor tela vem primeiro.' },
  { video: 'ana-estagio', autor: 'ana.souza', tipo: 'pitch', area: 'Tecnologia', horas: 7, views: 702, retencao: 0.69, tags: ['Python', 'JavaScript', 'Lógica'],
    gancho: 'Procuro meu primeiro estágio', legenda: 'Quarto semestre, monitora de lógica e tardes livres. Aprendo rápido e pergunto antes de quebrar. Remoto ou em Salvador.' },
  { video: 'rodrigo-freela', autor: 'rodrigo.mkt', tipo: 'freela', area: 'Marketing', horas: 11, views: 588, retencao: 0.62, tags: ['Shopify', 'E-commerce'], valor: 3500,
    gancho: 'Preciso de alguém para dividir', legenda: 'Loja virtual de uma marca de camiseta, 60 produtos, no Shopify. Eu faço foto e anúncio, você monta o tema. Prazo de três semanas.' },
  { video: 'felipe-rotina', autor: 'felipe.codes', tipo: 'bastidor', area: 'Tecnologia', horas: 16, views: 1755, retencao: 0.83, tags: ['Node.js', 'Git'],
    gancho: 'Trabalhar de casa é isso', legenda: '9h14, deploy marcado para as 9h15. Aí chega o chefe de verdade.' },
  { video: 'taina-solda', autor: 'taina.solda', tipo: 'oficio', area: 'Indústria', horas: 9, views: 812, retencao: 0.71, tags: ['Solda TIG', 'Aço inox'],
    gancho: 'Escama de peixe no inox', legenda: 'Cordão TIG em tubo de inox de 2 polegadas. O segredo é o ritmo da mão, não a máquina. Se a escama fica igual, o raio-X passa.' },
  { video: 'cida-bolo', autor: 'cida.moraes', tipo: 'oficio', area: 'Gastronomia', horas: 14, views: 964, retencao: 0.68, tags: ['Confeitaria', 'Bolo de andar'],
    gancho: 'Três andares, 40 minutos', legenda: 'Esse foi para uma festa de 60 pessoas em Contagem. Gelar entre um andar e outro é o que segura tudo no carro.' },
  { video: 'casco-vaga', autor: 'cascoestaleiro', tipo: 'vaga', vaga: 'solda', area: 'Indústria', horas: 70, views: 531, retencao: 0.52, tags: ['Solda TIG', 'NR-34'],
    gancho: 'Faltam 6 pessoas aqui', legenda: 'O rebocador novo precisa de seis soldadores até fevereiro. Pagamos a mudança de quem vem de outro estado.' },
  { video: 'jonas-quadro', autor: 'jonas.eletrica', tipo: 'oficio', area: 'Elétrica', horas: 21, views: 1107, retencao: 0.74, tags: ['Quadro elétrico', 'NR-10'],
    gancho: 'O antes me deu medo', legenda: 'Quadro de um prédio de 1988. Dezessete fios sem identificação e um disjuntor segurando três apartamentos. Agora cada um tem o seu.' },
  { video: 'rafa-codigo', autor: 'rafa.kimura', tipo: 'oficio', area: 'Tecnologia', horas: 28, views: 402, retencao: 0.49, tags: ['React', 'Acessibilidade'],
    gancho: 'A tela carregava em 9 s', legenda: 'Tirei 1,2 MB de coisa que ninguém usava e a tela passou a abrir em 1,4 s num celular de 2019. O resto foi trocar ícone por texto.' },
  { video: 'fornobento-vaga', autor: 'fornobento', tipo: 'vaga', vaga: 'confeitaria', area: 'Gastronomia', horas: 46, views: 688, retencao: 0.61, tags: ['Confeitaria', 'Boas práticas'],
    gancho: '5h20, primeira fornada', legenda: 'A vitrine da Savassi está procurando dono. Duas vagas de confeitaria, com salário na tela e pão de graça todo dia.' },
  { video: 'well-degrade', autor: 'well.naregua', tipo: 'oficio', area: 'Beleza', horas: 33, views: 1390, retencao: 0.77, tags: ['Degradê', 'Navalha'],
    gancho: 'Do zero ao dois, sem marca', legenda: 'Ele entrou para “só aparar”. Saiu pedindo foto. A transição é feita em quatro alturas, sempre com a mão leve.' },
  { video: 'voltara-vaga', autor: 'voltaraenergia', tipo: 'vaga', vaga: 'solar', area: 'Elétrica', horas: 118, views: 447, retencao: 0.55, tags: ['Energia solar', 'NR-35'],
    gancho: 'Seu escritório tem essa vista?', legenda: 'Quatro vagas de instalação em Recife. Se você é eletricista e nunca mexeu com solar, a gente ensina no telhado de treino.' },
  { video: 'marli-costura', autor: 'marli.costura', tipo: 'oficio', area: 'Moda', horas: 52, views: 593, retencao: 0.66, tags: ['Costura reta', 'Modelagem'],
    gancho: 'Do molde ao manequim', legenda: 'Peça-piloto de vestido em malha. Se a primeira sai certa, as outras quinhentas saem também. Por isso não tenho pressa aqui.' },
  { video: 'igor-estrada', autor: 'igor.naestrada', tipo: 'oficio', area: 'Logística', horas: 60, views: 775, retencao: 0.58, tags: ['CNH E', 'Direção defensiva'],
    gancho: 'Descida da serra às 17h40', legenda: 'Trinta e duas toneladas descendo no freio motor. Quem desce rápido é quem ainda não levou susto.' },
  { video: 'bruna-plantao', autor: 'bruna.enf', tipo: 'pitch', area: 'Saúde', horas: 26, views: 356, retencao: 0.57, tags: ['Punção venosa', 'Triagem'],
    gancho: 'Procuro clínica sem plantão', legenda: 'Seis anos de hospital e agora quero trabalhar de dia. Tenho COREN ativo, experiência em sala de vacina e referência de duas chefias.' },
  { video: 'pilha-vaga', autor: 'pilhasoftware', tipo: 'vaga', vaga: 'front', area: 'Tecnologia', horas: 92, views: 318, retencao: 0.46, tags: ['React', 'TypeScript'],
    gancho: 'Software de balcão', legenda: 'Uma vaga remota para quem gosta de tela simples. Quem usa é a dona da mercearia, com fila na frente dela.' },
  { video: 'davi-cafe', autor: 'davi.barista', tipo: 'oficio', area: 'Gastronomia', horas: 40, views: 640, retencao: 0.7, tags: ['Espresso', 'Latte art'],
    gancho: 'Folha em 6 segundos', legenda: 'Leite a 60 graus, bico perto da xícara e um corte no final. Errei umas trezentas antes dessa.' },
  { video: 'jonas-dica', autor: 'jonas.eletrica', tipo: 'dica', area: 'Elétrica', horas: 98, views: 2210, retencao: 0.81, tags: ['NR-10', 'Aterramento'],
    gancho: 'Seu benjamim está quente?', legenda: 'Air fryer, micro-ondas e cafeteira no mesmo benjamim passam de 4.000 W. Ele foi feito para bem menos que isso. Uma tomada para cada um.' },
  { video: 'rotanorte-vaga', autor: 'rotanorte', tipo: 'vaga', vaga: 'carreta', area: 'Logística', horas: 142, views: 489, retencao: 0.5, tags: ['CNH E', 'Amarração de carga'],
    gancho: 'Tempo na doca é pago', legenda: 'Oito vagas para carreteiro na rota Goiânia a Belém. São 11 dias rodando e 4 em casa, com diária livre.' },
  { video: 'tamarindo-bastidor', autor: 'clinicatamarindo', tipo: 'bastidor', area: 'Saúde', horas: 76, views: 274, retencao: 0.53, tags: ['Atendimento', 'Sala de vacina'],
    gancho: 'Segunda, 6h55', legenda: 'Cinco minutos antes de abrir. A Rosa da recepção traz o pão de queijo, e quem chega atrasado fica sem.' },
  { video: 'taina-pitch', autor: 'taina.solda', tipo: 'pitch', area: 'Indústria', horas: 17, views: 428, retencao: 0.63, tags: ['Solda TIG', 'Tubulação', 'NR-34'],
    gancho: 'Topo mudar de estado', legenda: 'Sou soldadora TIG, nove anos de profissão, NR-34 em dia. Quero estaleiro ou tubulação. Pode me mandar o corpo de prova.' },
]

const COMENTARIOS: [video: string, de: string, texto: string, horas: number][] = [
  ['lucas-player', 'growtech', 'Esse equalizador está liso. Já viu nossa vaga de estágio?', 4],
  ['lucas-player', 'mel.ribeiro', 'Me chama para fazer a capa dos discos!', 3],
  ['lucas-player', 'rafa.kimura', 'Três semanas para isso é rápido. Usou Web Audio?', 3],
  ['lucas-player', 'lucassilva.dev', '@rafa.kimura usei! Travei dois dias no volume, depois foi.', 2],
  ['growtech-vaga', 'ana.souza', 'Aceita quem está no quarto semestre?', 9],
  ['growtech-vaga', 'growtech', '@ana.souza aceita e gosta. Manda ver!', 8],
  ['mel-portfolio', 'lorena.dutra', 'A parte do “melhor tela primeiro” vale ouro.', 6],
  ['mel-portfolio', 'nextech', 'A gente lê portfólio exatamente assim.', 5],
  ['ana-estagio', 'neide.alves', 'Clara, simpática e disse o que quer. Perfeita.', 5],
  ['rodrigo-freela', 'lucassilva.dev', 'Já mexi em tema de Shopify. Tenho interesse!', 9],
  ['felipe-rotina', 'davi.barista', 'O gato aprovou o deploy?', 13],
  ['felipe-rotina', 'pilhasoftware', 'Aqui também temos um gerente assim.', 11],
  ['taina-solda', 'seu.antonio', 'Que mão firme. Isso não se aprende em vídeo, não.', 7],
  ['taina-solda', 'caio.prestes', 'Qual amperagem nesse tubo? O professor passou 90 e o meu furou.', 6],
  ['taina-solda', 'taina.solda', '@caio.prestes começa em 70 e sobe. Se furou, você parou a mão.', 5],
  ['taina-solda', 'cascoestaleiro', 'A gente tem um rebocador esperando por você em Itajaí.', 4],
  ['cida-bolo', 'neide.alves', 'O do meu sobrinho desabou na Via Expressa. Agora sei o motivo.', 11],
  ['cida-bolo', 'davi.barista', 'Usa manteiga ou chantininho nesse calor?', 10],
  ['jonas-quadro', 'voltaraenergia', 'Identificação em cada circuito. É assim que se faz.', 18],
  ['jonas-quadro', 'lorena.dutra', 'Mostrei para o síndico do meu prédio. Ele ficou quieto.', 15],
  ['jonas-quadro', 'seu.antonio', 'Em 88 a gente fazia assim mesmo. Que bom que mudou.', 12],
  ['rafa-codigo', 'lorena.dutra', 'Trocar ícone por texto devia ser lei.', 20],
  ['rafa-codigo', 'pilhasoftware', 'Nosso balcão agradece. Já viu a vaga?', 19],
  ['well-degrade', 'caio.prestes', 'Atende em Santa Catarina? Pergunto por um amigo.', 26],
  ['marli-costura', 'lorena.dutra', 'Eu ficaria uma hora vendo essa agulha.', 40],
  ['igor-estrada', 'rotanorte', 'Boa, Igor. Chegando na base tem café novo.', 50],
  ['jonas-dica', 'cida.moraes', 'Acabei de desligar a cafeteira. Obrigada e misericórdia.', 88],
  ['jonas-dica', 'marli.costura', 'Aqui na oficina eram quatro máquinas num só. Eram.', 80],
  ['bruna-plantao', 'neide.alves', 'Apresentação direta, com o que quer e o que não quer. Está certíssima.', 22],
  ['casco-vaga', 'caio.prestes', 'Pega quem ainda está no técnico?', 60],
  ['davi-cafe', 'cida.moraes', 'Vem para Minas que eu faço o bolo.', 30],
]

export async function semear(b: Banco) {
  const agora = Date.now()
  const senha = await cifrarSenha(randomBytes(24).toString('hex')) // ninguém entra por senha nas contas demo
  // Sorteio com semente fixa: a demonstração nasce sempre igual.
  let s = 20261226
  const sorte = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }

  b.transacao(() => {
    const ids = new Map<string, number>()
    const gravar = (g: Gente, tipo: 'pessoa' | 'empresa') => {
      const arquivo = tipo === 'pessoa' ? `${g.handle}.jpg` : `${g.handle}.svg`
      const { id } = b.rodar(`insert into usuarios (tipo, handle, nome, email, senha, cargo, cidade, uf, bio, area, interesses, aura, foto, aberto, demo, criado_em)
        values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)`, tipo, g.handle, g.nome, `${g.handle}@demo.invalid`, senha, g.cargo, g.cidade, g.uf, g.bio, g.area,
        JSON.stringify(g.interesses ?? []), g.aura, existsSync(`${PASTA}/fotos/${arquivo}`) ? `/midia/demo/fotos/${arquivo}` : null, Number(!!g.aberto),
        agora - Math.round((40 + 200 * sorte()) * DIA))
      ids.set(g.handle, id)
      g.habilidades?.forEach((h, i) => b.rodar('insert into habilidades values (?,?,?,?)', id, normalizar(h), h, i))
    }
    PESSOAS.forEach((g) => gravar(g, 'pessoa'))
    EMPRESAS.forEach((g) => gravar(g, 'empresa'))
    const id = (h: string) => ids.get(h)!
    const todos = [...ids.values()]
    // Contas que nascem sem curtir nem seguir além do combinado, para quem testa ver o próprio efeito.
    const limpos = new Set([id('lucassilva.dev'), id('taina.solda')])

    for (const g of PESSOAS) for (const [titulo, lugar, ini, fim, empresa] of g.experiencias ?? [])
      b.rodar('insert into experiencias (usuario_id, titulo, lugar, inicio, fim, empresa_id) values (?,?,?,?,?,?)', id(g.handle), titulo, lugar, ini, fim, empresa ? id(empresa) : null)
    for (const g of PESSOAS) (g.habilidades ?? []).forEach((h, i) => {
      for (const por of todos) if (por !== id(g.handle) && sorte() < 0.42 - i * 0.07) b.rodar('insert into confirmacoes values (?,?,?)', id(g.handle), normalizar(h), por)
    })

    const pares: [string, string][] = [
      ['lucassilva.dev', 'mel.ribeiro'], ['lucassilva.dev', 'rafa.kimura'], ['lucassilva.dev', 'felipe.codes'], ['growtech', 'ana.souza'], ['ana.souza', 'growtech'], ['mel.ribeiro', 'lorena.dutra'], ['ana.souza', 'felipe.codes'], ['rodrigo.mkt', 'mel.ribeiro'],
      ['taina.solda', 'cascoestaleiro'], ['cascoestaleiro', 'taina.solda'], ['taina.solda', 'jonas.eletrica'], ['taina.solda', 'marli.costura'], ['caio.prestes', 'taina.solda'],
      ['caio.prestes', 'cascoestaleiro'], ['cida.moraes', 'fornobento'], ['cida.moraes', 'davi.barista'], ['davi.barista', 'cida.moraes'], ['jonas.eletrica', 'voltaraenergia'],
      ['jonas.eletrica', 'taina.solda'], ['rafa.kimura', 'lorena.dutra'], ['lorena.dutra', 'rafa.kimura'], ['rafa.kimura', 'pilhasoftware'], ['igor.naestrada', 'rotanorte'], ['rotanorte', 'igor.naestrada'],
      ['neide.alves', 'cida.moraes'], ['neide.alves', 'bruna.enf'], ['seu.antonio', 'marli.costura'], ['marli.costura', 'seu.antonio'], ['seu.antonio', 'taina.solda'],
    ]
    const seguir = (a: number, z: number) => a !== z && b.rodar('insert or ignore into seguindo values (?,?,?)', a, z, agora - Math.round(30 * DIA * sorte()))
    pares.forEach(([a, z]) => seguir(id(a), id(z)))
    for (const a of todos) for (const z of todos) if (sorte() < 0.16 && !limpos.has(a)) seguir(a, z)

    const vagas = new Map<string, number>()
    for (const v of VAGAS) vagas.set(v.chave, b.rodar(`insert into vagas (empresa_id, titulo, area, cidade, uf, modelo, contrato, salario_min, salario_max, periodo,
        descricao, requisitos, beneficios, habilidades, prazo_resposta, vagas, criado_em) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id(v.empresa), v.titulo, v.area, v.cidade, v.uf, v.modelo, v.contrato, v.min, v.max, v.periodo ?? 'mes', v.descricao, JSON.stringify(v.requisitos),
      JSON.stringify(v.beneficios), JSON.stringify(v.habilidades), v.prazo, v.vagas ?? 1, agora - v.dias * DIA).id)

    const posts = new Map<string, number>()
    for (const p of POSTS) {
      const arquivo = `${PASTA}/videos/${p.video}.mp4`
      if (!existsSync(arquivo)) continue
      const medida = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', arquivo], { encoding: 'utf8', windowsHide: true })
      const duracao = Number(medida.stdout) || 10
      const envio = randomUUID()
      const em = agora - p.horas * HORA
      b.rodar(`insert into envios (id, usuario_id, status, video, poster, duracao, criado_em) values (?,?,'pronto',?,?,?,?)`, envio, id(p.autor),
        `/midia/demo/videos/${p.video}.mp4`, `/midia/demo/videos/${p.video}.jpg`, duracao, em)
      const { id: post } = b.rodar('insert into posts (autor_id, envio_id, tipo, legenda, gancho, tags, area, vaga_id, valor, criado_em) values (?,?,?,?,?,?,?,?,?,?)',
        id(p.autor), envio, p.tipo, p.legenda, p.gancho, JSON.stringify(p.tags), p.area, p.vaga ? vagas.get(p.vaga)! : null, p.valor ?? null, em)
      posts.set(p.video, post)
      for (let i = 0; i < p.views; i++) {
        const completo = sorte() < p.retencao
        b.rodar('insert into vistas (post_id, usuario_id, ms, completo, criado_em) values (?,null,?,?,?)', post, Math.round(duracao * 1000 * (completo ? 1 : 0.2 + 0.6 * sorte())), Number(completo), Math.round(em + (agora - em) * sorte()))
      }
      for (const u of todos) if (u !== id(p.autor) && !limpos.has(u)) {
        if (sorte() < p.retencao) b.rodar('insert into curtidas values (?,?,?)', post, u, Math.round(em + (agora - em) * sorte()))
        if (sorte() < 0.25) b.rodar('insert into salvos values (?,?,?)', post, u, Math.round(em + (agora - em) * sorte()))
      }
    }
    for (const [video, de, texto, horas] of COMENTARIOS) if (posts.has(video))
      b.rodar('insert into comentarios (post_id, usuario_id, texto, criado_em) values (?,?,?,?)', posts.get(video)!, id(de), texto, agora - horas * HORA)

    // [vaga, pessoa, situação, há quantas horas, respondida quantas horas depois, recado, motivo]
    const candidaturas: [string, string, string, number, number | null, string, string?][] = [
      ['estagio-front', 'ana.souza', 'enviada', 8, null, 'Fiz um site de horários de ônibus para a faculdade. Mostro no vídeo.'],
      ['estagio-front', 'caio.prestes', 'vista', 10, null, 'Estou trocando a oficina pelo código. Já fiz dois projetos.'],
      ['estagio-ux', 'mel.ribeiro', 'recusada', 40, 12, '', 'Buscamos mais experiência na área'],
      ['solda', 'taina.solda', 'enviada', 20, null, 'Posso fazer o corpo de prova qualquer dia. Consigo mudar em 20 dias.'],
      ['solda', 'caio.prestes', 'enviada', 44, null, 'Estou no terceiro módulo do técnico e moro a 15 minutos do estaleiro.'],
      ['solda', 'seu.antonio', 'recusada', 60, 20, 'Trabalho com madeira, mas barco também leva madeira.', 'Faltou um requisito obrigatório'],
      ['confeitaria', 'cida.moraes', 'enviada', 30, null, 'Moro em Contagem e já acordo às 4h. Levo um bolo para a prova.'],
      ['confeitaria', 'davi.barista', 'vista', 38, null, 'Quero sair do balcão e aprender vitrine. Topo mudar para BH.'],
      ['solar', 'jonas.eletrica', 'conversa', 80, 26, 'Já instalei dois sistemas pequenos por conta própria.'],
      ['solar', 'caio.prestes', 'recusada', 90, 40, '', 'A distância até o local pesou'],
      ['front', 'rafa.kimura', 'proposta', 88, 30, 'Mandei no vídeo um caso parecido com o de vocês.'],
      ['front', 'lorena.dutra', 'vista', 50, null, 'Sou designer, mas entrego o CSS pronto.'],
      ['carreta', 'igor.naestrada', 'contratada', 100 * 24, 70, 'MOPP em dia e sem ponto na carteira.'],
      ['carreta', 'jonas.eletrica', 'enviada', 9 * 24, null, 'Tenho CNH E há dois anos.'],
      ['tecnica', 'bruna.enf', 'vista', 28, null, 'Quero sair do plantão noturno. Posso começar em 30 dias.'],
      ['tecnica', 'neide.alves', 'recusada', 7 * 24, 30, '', 'Faltou um requisito obrigatório'],
      ['suporte', 'caio.prestes', 'enviada', 26, null, 'Estudo de manhã, a tarde é livre.'],
    ]
    for (const [vaga, quem, status, horas, resposta, recado, motivo] of candidaturas) {
      const em = agora - horas * HORA
      const prazo = VAGAS.find((v) => v.chave === vaga)!.prazo
      b.rodar('insert into candidaturas (vaga_id, usuario_id, status, recado, motivo, criado_em, prazo, respondida_em) values (?,?,?,?,?,?,?,?)',
        vagas.get(vaga)!, id(quem), status, recado, motivo ?? null, em, em + prazo * DIA, resposta == null ? null : em + resposta * HORA)
    }

    const conversar = (um: string, outro: string, vaga: string | null, falas: [string, string, number][], lida = true) => {
      const [a, z] = id(um) < id(outro) ? [id(um), id(outro)] : [id(outro), id(um)]
      const { id: c } = b.rodar('insert into conversas (a_id, b_id, vaga_id, criado_em) values (?,?,?,?)', a, z, vaga ? vagas.get(vaga)! : null, agora - 60 * HORA)
      let ultima = 0
      for (const [de, texto, horas] of falas) ultima = b.rodar('insert into mensagens (conversa_id, autor_id, texto, criado_em) values (?,?,?,?)', c, id(de), texto, agora - horas * HORA).id
      const quemFalou = id(falas.at(-1)![0])
      b.rodar('update conversas set a_leu = ?, b_leu = ? where id = ?', lida || quemFalou === a ? ultima : 0, lida || quemFalou === z ? ultima : 0, c)
    }
    conversar('voltaraenergia', 'jonas.eletrica', 'solar', [
      ['voltaraenergia', 'Oi, Jonas! Vimos seu quadro de 1988 e o time parou para assistir. Consegue vir quinta às 9h?', 54],
      ['jonas.eletrica', 'Opa, consigo sim. Levo os certificados?', 53],
      ['voltaraenergia', 'NR-10 e NR-35, por favor. É na Rua do Sol, 140, segundo andar. Tem café.', 52],
    ])
    conversar('pilhasoftware', 'rafa.kimura', 'front', [
      ['pilhasoftware', 'Rafael, a tela de 9 segundos era igualzinha à nossa. Bora conversar?', 58],
      ['rafa.kimura', 'Bora. Prefiro à tarde, de manhã eu levo a filha na escola.', 57],
      ['pilhasoftware', 'Fechado. A proposta chegou aí: PJ, R$ 11.500, começando dia 12.', 5],
    ], false)
    conversar('taina.solda', 'jonas.eletrica', null, [
      ['jonas.eletrica', 'Tainá, tu indica máscara de solda boa e barata?', 31],
      ['taina.solda', 'Indico a que não falha. Barata sai cara no olho, visse.', 30],
      ['jonas.eletrica', 'Kkkk anotado. Manda o modelo que eu compro hoje.', 6],
    ], false)

    const aviso = (para: string, tipo: string, de: string, texto: string, link: string, horas: number, lido = 0) =>
      b.rodar('insert into avisos (usuario_id, tipo, de_id, texto, link, lido, criado_em) values (?,?,?,?,?,?,?)', id(para), tipo, id(de), texto, link, lido, agora - horas * HORA)
    // Interesses: [de, para, vídeo que chamou a atenção, há quantas horas]. Quando vai e volta, é match.
    const interesses: [string, string, string | null, number][] = [
      ['growtech', 'lucassilva.dev', 'lucas-player', 4], ['mel.ribeiro', 'lucassilva.dev', 'lucas-player', 3], ['lucassilva.dev', 'mel.ribeiro', 'mel-portfolio', 2.5],
      ['felipe.codes', 'lucassilva.dev', null, 26], ['cascoestaleiro', 'taina.solda', 'taina-solda', 5], ['growtech', 'ana.souza', 'ana-estagio', 6], ['ana.souza', 'growtech', 'growtech-vaga', 5],
      ['voltaraenergia', 'jonas.eletrica', 'jonas-quadro', 18], ['nextech', 'mel.ribeiro', 'mel-portfolio', 6], ['fornobento', 'cida.moraes', 'cida-bolo', 12],
    ]
    for (const [de, para, video, horas] of interesses)
      b.rodar('insert into interesses values (?,?,?,?)', id(de), id(para), video ? posts.get(video) ?? null : null, Math.round(agora - horas * HORA))
    conversar('mel.ribeiro', 'lucassilva.dev', null, [
      ['mel.ribeiro', 'Deu match! Seu player merece uma capa bonita. Bora fazer junto?', 2.4],
      ['lucassilva.dev', 'Bora! Eu cuido do código e você do visual?', 2.2],
      ['mel.ribeiro', 'Fechado. Mandei três ideias de cor, vê qual combina.', 1.5],
    ], false)
    conversar('growtech', 'ana.souza', null, [['growtech', 'Oi, Ana! Gostamos do seu vídeo. Pode falar amanhã às 15h?', 4], ['ana.souza', 'Posso sim! Já deixei a tarde livre.', 3.5]])
    aviso('lucassilva.dev', 'interesse', 'growtech', 'GrowTech tem interesse em falar com você', '/recados?aba=interesses', 4)
    aviso('lucassilva.dev', 'interesse', 'felipe.codes', 'Felipe Nunes tem interesse em falar com você', '/recados?aba=interesses', 26, 1)
    if (posts.has('lucas-player')) {
      const link = `/v/${posts.get('lucas-player')}`
      aviso('lucassilva.dev', 'comentou', 'growtech', 'GrowTech comentou: Esse equalizador está liso. Já viu nossa vaga de estágio?', link, 4)
      aviso('lucassilva.dev', 'comentou', 'rafa.kimura', 'Rafael Kimura comentou: Três semanas para isso é rápido. Usou Web Audio?', link, 3, 1)
    }
    aviso('growtech', 'candidatura', 'ana.souza', 'Ana Souza tem interesse na vaga Estágio em desenvolvimento web', `/triagem/${vagas.get('estagio-front')}`, 8)
    if (posts.has('taina-solda')) {
      const link = `/v/${posts.get('taina-solda')}`
      aviso('taina.solda', 'comentou', 'cascoestaleiro', 'Casco Estaleiro comentou: A gente tem um rebocador esperando por você em Itajaí.', link, 4)
      aviso('taina.solda', 'curtiu', 'seu.antonio', 'Antônio Brandão curtiu seu vídeo', link, 7)
      aviso('taina.solda', 'comentou', 'caio.prestes', 'Caio Prestes comentou: Qual amperagem nesse tubo? O professor passou 90 e o meu furou.', link, 6, 1)
    }
    aviso('taina.solda', 'seguiu', 'cascoestaleiro', 'Casco Estaleiro começou a seguir você', '/u/cascoestaleiro', 19, 1)
    aviso('taina.solda', 'confirmou', 'jonas.eletrica', 'Jonas Ferreira confirmou que você manda bem em Solda TIG', '/u/taina.solda', 32, 1)
    aviso('cascoestaleiro', 'candidatura', 'taina.solda', 'Tainá Rocha tem interesse na vaga Soldador(a) naval', `/triagem/${vagas.get('solda')}`, 20)
    aviso('cascoestaleiro', 'candidatura', 'caio.prestes', 'Caio Prestes tem interesse na vaga Soldador(a) naval', `/triagem/${vagas.get('solda')}`, 44)
    aviso('fornobento', 'candidatura', 'cida.moraes', 'Cida Moraes tem interesse na vaga Confeiteiro(a) de vitrine', `/triagem/${vagas.get('confeitaria')}`, 30)
  })
}

// "npm run semente": refaz só a demonstração. Contas criadas por gente continuam como estão.
if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const dados = resolve(process.env.TRAMPEE_DADOS ?? resolve(import.meta.dirname, '../dados'))
  const b = new Banco(`${dados}/trampee.db`)
  const { mudou } = b.rodar('delete from usuarios where demo = 1')
  await semear(b)
  console.log(`Demonstração refeita (${mudou} contas antigas saíram). Vídeos no ar: ${b.um('select count(*) n from posts p join usuarios u on u.id = p.autor_id where u.demo = 1')!.n}`)
  b.fechar()
}
