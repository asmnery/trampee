// Dados de demonstração. Perfis, empresas e vagas são inventados; as imagens são cenas reais de banco (ver CREDITOS.md).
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
  { handle: 'davi.barista', nome: 'Davi Nogueira', cargo: 'Barista', cidade: 'Belo Horizonte', uf: 'MG', area: 'Gastronomia', aura: 'laranja', aberto: true,
    bio: 'Abro a cafeteria às 6h30 e sei o pedido de metade da rua. Quero aprender torra.',
    interesses: ['Gastronomia', 'Vendas'], habilidades: ['Espresso', 'Vaporização de leite', 'Atendimento', 'Abertura de loja', 'Boas práticas'],
    experiencias: [['Barista', 'Cafeteria na Savassi', '2023-11', null], ['Atendente', 'Padaria do bairro', '2021-03', '2023-10']] },
  { handle: 'bia.confeita', nome: 'Bia Moraes', cargo: 'Confeiteira', cidade: 'Contagem', uf: 'MG', area: 'Gastronomia', aura: 'rosa', aberto: true,
    bio: 'Cupcake, bolo pequeno e muito coração de açúcar. Faço encomenda de casa e quero uma vitrine para cuidar.',
    interesses: ['Gastronomia', 'Vendas'], habilidades: ['Confeitaria', 'Bico de confeitar', 'Controle de custo', 'Boas práticas', 'Encomendas'],
    experiencias: [['Confeiteira por conta própria', 'Cozinha de casa', '2022-05', null], ['Auxiliar de cozinha', 'Restaurante de quilo', '2019-08', '2022-04']] },
  { handle: 'duda.make', nome: 'Duda Martins', cargo: 'Maquiadora', cidade: 'Rio de Janeiro', uf: 'RJ', area: 'Beleza', aura: 'vermelho',
    bio: 'Noiva, palco e editorial. Pele leve, olho forte e hora marcada que é hora marcada.',
    interesses: ['Beleza', 'Moda', 'Marketing'], habilidades: ['Maquiagem social', 'Pele', 'Maquiagem artística', 'Delineado', 'Cílios'],
    experiencias: [['Maquiadora', 'Autônoma', '2019-02', null]] },
  { handle: 'well.naregua', nome: 'Wellington Paiva', cargo: 'Barbeiro', cidade: 'São Gonçalo', uf: 'RJ', area: 'Beleza', aura: 'azul',
    bio: 'Colete, máquina e conversa boa. Cadeira 2 da barbearia da praça, de terça a sábado.',
    interesses: ['Beleza', 'Moda'], habilidades: ['Degradê', 'Tesoura', 'Barba', 'Atendimento'],
    experiencias: [['Barbeiro', 'Barbearia da Praça', '2020-09', null]] },
  { handle: 'antonio.marcenaria', nome: 'Antônio Brandão', cargo: 'Marceneiro', cidade: 'Joinville', uf: 'SC', area: 'Construção', aura: 'amarelo', aberto: true,
    bio: 'Mesa, deck e porta que fecha sem empurrar. Meço duas vezes, corto uma.',
    interesses: ['Construção', 'Design'], habilidades: ['Serra de esquadria', 'Encaixe', 'Móvel sob medida', 'Leitura de projeto', 'Acabamento'],
    experiencias: [['Marceneiro', 'Oficina própria', '2009-01', null], ['Ajudante de marcenaria', 'Fábrica de esquadrias', '2003-05', '2008-12']] },
  { handle: 'jonas.funilaria', nome: 'Jonas Ferreira', cargo: 'Funileiro e pintor', cidade: 'Recife', uf: 'PE', area: 'Indústria', aura: 'ciano', aberto: true,
    bio: 'Tiro amassado, preparo e pinto. Se você achar onde era a batida, eu refaço.',
    interesses: ['Indústria'], habilidades: ['Martelinho', 'Pintura automotiva', 'Mistura de tinta', 'Polimento'],
    experiencias: [['Funileiro e pintor', 'Oficina na Imbiribeira', '2017-04', null]] },
  { handle: 'igor.balcao', nome: 'Igor Batista', cargo: 'Bartender', cidade: 'Belém', uf: 'PA', area: 'Gastronomia', aura: 'vermelho', aberto: true,
    bio: 'Drink com fruta da estação e gelo do tamanho certo. Trabalho bem no balcão cheio.',
    interesses: ['Gastronomia', 'Vendas'], habilidades: ['Coquetelaria', 'Carta de drinks', 'Atendimento', 'Controle de estoque'],
    experiencias: [['Bartender', 'Bar na Cidade Velha', '2021-10', null]] },
  { handle: 'theo.ribeiro', nome: 'Theo Ribeiro', cargo: 'Designer de marcas', cidade: 'Curitiba', uf: 'PR', area: 'Design', aura: 'verde', aberto: true,
    bio: 'Desenho marca que funciona no letreiro e no carimbo. Começo no papel, termino no arquivo certo.',
    interesses: ['Design', 'Marketing', 'Tecnologia'], habilidades: ['Identidade visual', 'Illustrator', 'Ilustração', 'Figma', 'Embalagem'],
    experiencias: [['Designer', 'Autônomo', '2022-01', null], ['Assistente de arte', 'Gráfica em Curitiba', '2019-06', '2021-12']] },
  { handle: 'felipe.codes', nome: 'Felipe Nunes', cargo: 'Dev back-end', cidade: 'São Paulo', uf: 'SP', area: 'Tecnologia', aura: 'azul',
    bio: 'Entrei como estagiário e hoje reviso o código de quem chega. Gosto de teste que passa na sexta.',
    interesses: ['Tecnologia', 'Educação'], habilidades: ['Node.js', 'API REST', 'PostgreSQL', 'Git', 'Testes'],
    experiencias: [['Dev back-end', 'GrowTech', '2024-02', null, 'growtech'], ['Estágio em desenvolvimento', 'GrowTech', '2023-01', '2024-01', 'growtech']] },
  { handle: 'rodrigo.trilhas', nome: 'Rodrigo Mendes', cargo: 'Músico e produtor de trilhas', cidade: 'Fortaleza', uf: 'CE', area: 'Marketing', aura: 'lima',
    bio: 'Faço trilha para vídeo curto, podcast e propaganda de bairro. Gravo tudo na sala de casa.',
    interesses: ['Marketing', 'Design'], habilidades: ['Violão', 'Gravação de voz', 'Trilha sonora', 'Mixagem'],
    experiencias: [['Produtor de trilhas', 'Autônomo', '2021-04', null]] },
  { handle: 'lorena.filme', nome: 'Lorena Dutra', cargo: 'Fotógrafa', cidade: 'Florianópolis', uf: 'SC', area: 'Design', aura: 'verde', aberto: true,
    bio: 'Retrato e produto, em digital e em filme. Doze fotos por rolo ensinam a olhar antes.',
    interesses: ['Design', 'Moda', 'Marketing'], habilidades: ['Fotografia', 'Retrato', 'Foto de produto', 'Lightroom', 'Filme 120'],
    experiencias: [['Fotógrafa', 'Autônoma', '2020-03', null]] },
  { handle: 'marli.horta', nome: 'Marli Schneider', cargo: 'Agricultora', cidade: 'Blumenau', uf: 'SC', area: 'Outra', aura: 'lima',
    bio: 'Horta sem veneno e entrega às quintas. Ensino quem quer começar com um canteiro só.',
    interesses: ['Outra', 'Gastronomia', 'Educação'], habilidades: ['Horta orgânica', 'Compostagem', 'Colheita', 'Venda direta'],
    experiencias: [['Agricultora', 'Sítio da família', '2012-09', null]] },
  { handle: 'camila.move', nome: 'Camila Prado', cargo: 'Professora de yoga', cidade: 'Goiânia', uf: 'GO', area: 'Educação', aura: 'ciano',
    bio: 'Aula no parque e pela câmera. Turma pequena, para eu saber o nome de todo mundo.',
    interesses: ['Educação', 'Saúde'], habilidades: ['Yoga', 'Aula on-line', 'Respiração', 'Condução de grupo'],
    experiencias: [['Professora de yoga', 'Autônoma', '2018-07', null]] },
  { handle: 'ana.souza', nome: 'Ana Takeda', cargo: 'Estudante de Sistemas', cidade: 'São Paulo', uf: 'SP', area: 'Tecnologia', aura: 'azul', aberto: true,
    bio: 'Troquei a contabilidade pelo código aos 29. Quarto semestre e muita planilha automatizada.',
    interesses: ['Tecnologia', 'Administração'], habilidades: ['JavaScript', 'React', 'Python', 'Git', 'Excel'],
    experiencias: [['Analista contábil', 'Escritório na Vila Mariana', '2020-02', '2026-06']] },
  { handle: 'lucas.corre', nome: 'Lucas Silva', cargo: 'Entregador de bike', cidade: 'Salvador', uf: 'BA', area: 'Logística', aura: 'verde', aberto: true,
    bio: 'Quarenta quilômetros por dia e zero multa. Procuro rota fixa, com carteira assinada.',
    interesses: ['Logística', 'Vendas'], habilidades: ['Entrega de bike', 'Rotas', 'Atendimento', 'Pontualidade'],
    experiencias: [['Entregador por aplicativo', 'Autônomo', '2024-06', null]] },
  { handle: 'bruna.enf', nome: 'Bruna Lacerda', cargo: 'Técnica de enfermagem', cidade: 'Goiânia', uf: 'GO', area: 'Saúde', aura: 'ciano', aberto: true,
    bio: 'Plantão de 12 por 36 há seis anos. Paciente calmo começa com quem explica o que vai fazer.',
    interesses: ['Saúde', 'Educação'], habilidades: ['Aferição de pressão', 'Punção venosa', 'Triagem', 'COREN ativo'],
    experiencias: [['Técnica de enfermagem', 'Hospital regional', '2020-06', null]] },
  { handle: 'neide.barro', nome: 'Neide Alves', cargo: 'Ceramista', cidade: 'Caruaru', uf: 'PE', area: 'Outra', aura: 'amarelo',
    bio: 'Barro, torno e paciência. Vendo na feira e por encomenda, e aceito aprendiz.',
    interesses: ['Outra', 'Design'], habilidades: ['Torno', 'Esmaltação', 'Queima', 'Peça utilitária'], experiencias: [['Ceramista', 'Ateliê próprio', '1998-01', null]] },
]

const EMPRESAS: Gente[] = [
  { handle: 'growtech', nome: 'GrowTech', cargo: 'Sistema de gestão para escolas', cidade: 'São Paulo', uf: 'SP', area: 'Tecnologia', aura: 'azul',
    bio: 'Vinte e duas pessoas e um sistema que tira o caderno de chamada da mão do professor.' },
  { handle: 'fornobento', nome: 'Forno Bento', cargo: 'Padaria de fermentação natural', cidade: 'Belo Horizonte', uf: 'MG', area: 'Gastronomia', aura: 'laranja',
    bio: 'Três lojas, 41 pessoas e um forno que não apaga desde 2015. A primeira fornada sai às 5h20.' },
  { handle: 'vigareformas', nome: 'Viga Reformas', cargo: 'Reforma e marcenaria', cidade: 'Joinville', uf: 'SC', area: 'Construção', aura: 'vermelho',
    bio: 'Casa, loja e galpão. Obra limpa no fim do dia e pagamento toda sexta.' },
  { handle: 'rotanorte', nome: 'Rota Norte', cargo: 'Armazém e transporte de madeira', cidade: 'Goiânia', uf: 'GO', area: 'Logística', aura: 'verde',
    bio: 'Madeira certificada, armazém coberto e escala que respeita o descanso.' },
  { handle: 'casaaroeira', nome: 'Casa Aroeira', cargo: 'Loja de roupas', cidade: 'São Paulo', uf: 'SP', area: 'Moda', aura: 'lima',
    bio: 'Duas lojas de rua e um estoque onde cada caixa tem nome. Comissão paga no dia 5.' },
  { handle: 'pilhasoftware', nome: 'Pilha', cargo: 'Software para comércio pequeno', cidade: 'Florianópolis', uf: 'SC', area: 'Tecnologia', aura: 'laranja',
    bio: 'Fazemos o sistema que a mercearia usa para vender, repor e fechar o caixa. Time de 14, todo remoto.' },
  { handle: 'cascoestaleiro', nome: 'Marina Casco', cargo: 'Limpeza e manutenção de barcos', cidade: 'Itajaí', uf: 'SC', area: 'Outra', aura: 'amarelo',
    bio: 'Bote, lancha e veleiro. Quem trabalha aqui almoça olhando para a água.' },
]

interface VagaSemente {
  chave: string; empresa: string; titulo: string; area: Area; cidade: string; uf: string; modelo: Modelo; contrato: Contrato
  min: number; max: number; periodo?: Periodo; prazo: number; vagas?: number; dias: number
  descricao: string; requisitos: string[]; beneficios: string[]; habilidades: string[]
}
const VAGAS: VagaSemente[] = [
  { chave: 'padeiro', empresa: 'fornobento', titulo: 'Padeiro(a) de fermentação natural', area: 'Gastronomia', cidade: 'Belo Horizonte', uf: 'MG', modelo: 'Presencial', contrato: 'CLT', min: 2900, max: 3700, prazo: 4, vagas: 2, dias: 2,
    descricao: 'Você modela, fermenta e assa os pães da loja da Savassi. Entrada às 4h30, saída às 12h50. Domingo é dia de escala, um sim e dois não.',
    requisitos: ['Experiência com massa de fermentação longa', 'Curso de boas práticas', 'Acordar cedo sem drama'],
    beneficios: ['Pão de graça todo dia', 'Condução paga na madrugada', 'Curso de panificação por nossa conta'],
    habilidades: ['Boas práticas', 'Confeitaria', 'Controle de custo'] },
  { chave: 'balcao', empresa: 'fornobento', titulo: 'Barista e atendimento', area: 'Gastronomia', cidade: 'Belo Horizonte', uf: 'MG', modelo: 'Presencial', contrato: 'CLT', min: 2300, max: 2800, prazo: 4, vagas: 3, dias: 1,
    descricao: 'O balcão de café da loja nova, no Santo Antônio. Máquina de dois grupos, moinho bom e cliente que volta todo dia. Turno das 6h30 às 14h50.',
    requisitos: ['Tirar espresso e vaporizar leite', 'Gostar de gente antes das 7h'],
    beneficios: ['Gorjeta dividida por igual', 'Vale-transporte', 'Café da manhã com a equipe'],
    habilidades: ['Espresso', 'Vaporização de leite', 'Atendimento', 'Boas práticas'] },
  { chave: 'estagio-front', empresa: 'growtech', titulo: 'Estágio em desenvolvimento web', area: 'Tecnologia', cidade: 'São Paulo', uf: 'SP', modelo: 'Híbrido', contrato: 'Estágio', min: 2000, max: 2400, prazo: 4, vagas: 3, dias: 1,
    descricao: 'Você entra num time de cinco pessoas e coloca código no ar na segunda semana, com alguém revisando junto. São seis horas por dia, duas vezes por semana no escritório da Vila Mariana.',
    requisitos: ['Estar na faculdade ou no técnico', 'Já ter feito qualquer projeto em React ou JavaScript', 'Mostrar esse projeto num vídeo'],
    beneficios: ['Notebook da empresa', 'Vale-refeição de R$ 35 por dia', 'Mentoria toda sexta', '4 dos últimos 5 estagiários ficaram'],
    habilidades: ['React', 'JavaScript', 'Git', 'Python'] },
  { chave: 'marceneiro', empresa: 'vigareformas', titulo: 'Marceneiro(a) de obra', area: 'Construção', cidade: 'Joinville', uf: 'SC', modelo: 'Presencial', contrato: 'CLT', min: 3400, max: 4600, prazo: 5, vagas: 4, dias: 3,
    descricao: 'Deck, forro e parede de madeira em três obras na cidade. Das 7h às 16h48, com sexta mais curta. A ferramenta é nossa e fica trancada na obra.',
    requisitos: ['Prática com serra de esquadria e pinador', 'Ler projeto simples', 'NR-35, ou a gente paga o curso'],
    beneficios: ['Vale-alimentação de R$ 640', 'Pagamento toda sexta', 'EPI trocado sem burocracia'],
    habilidades: ['Serra de esquadria', 'Encaixe', 'Acabamento', 'Leitura de projeto'] },
  { chave: 'empilhadeira', empresa: 'rotanorte', titulo: 'Operador(a) de empilhadeira', area: 'Logística', cidade: 'Goiânia', uf: 'GO', modelo: 'Presencial', contrato: 'CLT', min: 2600, max: 3200, prazo: 7, vagas: 3, dias: 6,
    descricao: 'Movimentar pacotes de madeira no armazém coberto e carregar os caminhões da manhã. Turno das 6h às 14h20, sem hora extra surpresa.',
    requisitos: ['Curso de empilhadeira em dia', 'CNH B', 'Atenção com quem está a pé'],
    beneficios: ['Refeitório no local', 'Plano de saúde', 'Reciclagem do curso paga'],
    habilidades: ['Rotas', 'Pontualidade'] },
  { chave: 'entrega', empresa: 'fornobento', titulo: 'Entregador(a) de bike, rota fixa', area: 'Logística', cidade: 'Belo Horizonte', uf: 'MG', modelo: 'Presencial', contrato: 'CLT', min: 2100, max: 2500, prazo: 4, vagas: 2, dias: 4,
    descricao: 'Pão quente para 30 assinantes, sempre nas mesmas ruas, das 6h às 12h. A bike elétrica é da padaria, e quem conserta também.',
    requisitos: ['Pedalar bem no trânsito', 'Chegar no horário'],
    beneficios: ['Bike, capacete e capa de chuva', 'Seguro de vida', 'Tarde livre'],
    habilidades: ['Entrega de bike', 'Rotas', 'Pontualidade', 'Atendimento'] },
  { chave: 'vendas', empresa: 'casaaroeira', titulo: 'Vendedor(a) de loja', area: 'Vendas', cidade: 'São Paulo', uf: 'SP', modelo: 'Presencial', contrato: 'CLT', min: 2200, max: 3900, prazo: 3, vagas: 2, dias: 2,
    descricao: 'Atender, montar vitrine e cuidar do estoque da loja de Pinheiros. O valor maior já conta a comissão média dos últimos seis meses.',
    requisitos: ['Gostar de roupa e de gente', 'Disponibilidade aos sábados'],
    beneficios: ['Comissão de 4%', '40% de desconto na loja', 'Um domingo de trabalho por mês, no máximo'],
    habilidades: ['Atendimento', 'Controle de estoque'] },
  { chave: 'suporte', empresa: 'pilhasoftware', titulo: 'Atendimento a clientes, remoto', area: 'Vendas', cidade: 'Florianópolis', uf: 'SC', modelo: 'Remoto', contrato: 'CLT', min: 2700, max: 3100, prazo: 5, vagas: 2, dias: 7,
    descricao: 'Você ajuda o comerciante que travou no fechamento do caixa, por voz e por mensagem. Seis horas por dia, de casa, com alguém do time sempre por perto.',
    requisitos: ['Falar e escrever com calma', 'Internet estável', 'Lugar silencioso para atender'],
    beneficios: ['Fone e computador enviados', 'Auxílio internet de R$ 120', 'Sem meta de tempo por ligação'],
    habilidades: ['Atendimento', 'Excel'] },
  { chave: 'marina', empresa: 'cascoestaleiro', titulo: 'Auxiliar de manutenção de barcos', area: 'Outra', cidade: 'Itajaí', uf: 'SC', modelo: 'Presencial', contrato: 'CLT', min: 2100, max: 2600, prazo: 5, vagas: 2, dias: 5,
    descricao: 'Lavar, conferir e deixar o barco pronto para sair. Ensinamos motor e casco nos três primeiros meses. Quando chove forte, o serviço é dentro do galpão.',
    requisitos: ['Saber nadar', 'Disposição para trabalho ao ar livre'],
    beneficios: ['Uniforme e protetor solar', 'Curso de motor de popa', 'Almoço no local'],
    habilidades: ['Polimento', 'Pontualidade'] },
]

interface PostSemente { video: string; autor: string; tipo: TipoPost; gancho: string; legenda: string; tags: string[]; area: Area; vaga?: string; horas: number; views: number; retencao: number; valor?: number }
const POSTS: PostSemente[] = [
  { video: 'davi-cafe', autor: 'davi.barista', tipo: 'oficio', area: 'Gastronomia', horas: 7, views: 1240, retencao: 0.78, tags: ['Espresso', 'Atendimento'],
    gancho: 'Seu café passa por aqui', legenda: 'Moer na hora, nivelar e apertar reto. Se o pó fica torto, a água acha o caminho fácil e o café sai aguado.' },
  { video: 'bia-cupcake', autor: 'bia.confeita', tipo: 'oficio', area: 'Gastronomia', horas: 9, views: 1864, retencao: 0.81, tags: ['Confeitaria', 'Encomendas'],
    gancho: '48 cupcakes antes das 10h', legenda: 'Encomenda de aniversário, toda em rosa e vermelho. O segredo do topo é cobertura fria e mão quente.' },
  { video: 'fornobento-vaga', autor: 'fornobento', tipo: 'vaga', vaga: 'padeiro', area: 'Gastronomia', horas: 30, views: 902, retencao: 0.66, tags: ['Boas práticas'],
    gancho: 'Do pó ao pão', legenda: 'Duas vagas para quem entende de massa. Salário na tela, condução paga na madrugada e pão de graça todo dia.' },
  { video: 'duda-make', autor: 'duda.make', tipo: 'oficio', area: 'Beleza', horas: 12, views: 1533, retencao: 0.76, tags: ['Maquiagem social', 'Maquiagem artística'],
    gancho: 'Do rosto limpo ao palco', legenda: 'Foto do antes, pele leve e só depois a cor. As pedrinhas vão por último, uma por uma, com pinça.' },
  { video: 'ana-estagio', autor: 'ana.souza', tipo: 'pitch', area: 'Tecnologia', horas: 6, views: 742, retencao: 0.7, tags: ['React', 'JavaScript'],
    gancho: 'Troquei a planilha pelo código', legenda: 'Fui contadora por seis anos e agora estou no quarto semestre de Sistemas. Procuro estágio em São Paulo ou remoto.' },
  { video: 'antonio-bancada', autor: 'antonio.marcenaria', tipo: 'oficio', area: 'Construção', horas: 15, views: 1105, retencao: 0.74, tags: ['Serra de esquadria', 'Encaixe'],
    gancho: 'Meço duas vezes, corto uma', legenda: 'Estrutura de um deck de 12 m². O encaixe certo segura mais que parafuso, mas eu ponho o parafuso também.' },
  { video: 'viga-vaga', autor: 'vigareformas', tipo: 'vaga', vaga: 'marceneiro', area: 'Construção', horas: 52, views: 611, retencao: 0.55, tags: ['Serra de esquadria', 'Acabamento'],
    gancho: 'Quatro vagas nesta obra', legenda: 'Marcenaria de obra em Joinville. A ferramenta é nossa, o pagamento é toda sexta e o curso de altura a gente paga.' },
  { video: 'igor-drink', autor: 'igor.balcao', tipo: 'oficio', area: 'Gastronomia', horas: 20, views: 1690, retencao: 0.79, tags: ['Coquetelaria', 'Carta de drinks'],
    gancho: 'Batido por 12 segundos', legenda: 'Frutas vermelhas e limão. Doze segundos de coqueteleira gelam sem aguar. Côo duas vezes, e a hortelã só entra no fim.' },
  { video: 'theo-marca', autor: 'theo.ribeiro', tipo: 'oficio', area: 'Design', horas: 24, views: 868, retencao: 0.68, tags: ['Identidade visual', 'Ilustração'],
    gancho: 'Do rascunho ao arquivo final', legenda: 'Marca para uma loja de decoração. Foram três dias no papel e um no computador, nessa ordem.' },
  { video: 'growtech-vaga', autor: 'growtech', tipo: 'vaga', vaga: 'estagio-front', area: 'Tecnologia', horas: 40, views: 736, retencao: 0.58, tags: ['React', 'JavaScript'],
    gancho: 'Falta gente nesta mesa', legenda: 'Três vagas de estágio em desenvolvimento web. Seu código vai para o ar na segunda semana, com gente do lado para ajudar.' },
  { video: 'marli-horta', autor: 'marli.horta', tipo: 'bastidor', area: 'Outra', horas: 18, views: 1322, retencao: 0.8, tags: ['Horta orgânica', 'Colheita'],
    gancho: 'Quinta é dia de colher', legenda: 'Alho-poró, couve e erva-doce. Sai da terra de manhã e chega na sua porta à tarde.' },
  { video: 'rodrigo-trilha', autor: 'rodrigo.trilhas', tipo: 'freela', area: 'Marketing', horas: 11, views: 654, retencao: 0.64, tags: ['Trilha sonora', 'Gravação de voz'], valor: 1200,
    gancho: 'Preciso de alguém que filme', legenda: 'Gravo quatro músicas em dois dias e quero vídeo de cada uma. Eu cuido do som, você cuida da imagem. Em Fortaleza.' },
  { video: 'jonas-pintura', autor: 'jonas.funilaria', tipo: 'oficio', area: 'Indústria', horas: 28, views: 1417, retencao: 0.73, tags: ['Pintura automotiva', 'Martelinho'],
    gancho: 'Aqui tinha um amassado', legenda: 'Martelo, massa, lixa e três demãos. A cor eu acerto na balança, porque cor de carro velho não vem pronta.' },
  { video: 'aroeira-vaga', autor: 'casaaroeira', tipo: 'vaga', vaga: 'vendas', area: 'Vendas', horas: 44, views: 498, retencao: 0.52, tags: ['Atendimento'],
    gancho: 'Do estoque à vitrine', legenda: 'Duas vagas na loja de Pinheiros. Quem vende também monta a vitrine, e a comissão cai no dia 5.' },
  { video: 'camila-aula', autor: 'camila.move', tipo: 'bastidor', area: 'Educação', horas: 22, views: 977, retencao: 0.72, tags: ['Yoga', 'Aula on-line'],
    gancho: 'Minha sala de aula é o parque', legenda: 'Celular apoiado na garrafa de água e 14 alunos do outro lado. Funciona melhor que o tripé que eu esqueci.' },
  { video: 'lorena-analogica', autor: 'lorena.filme', tipo: 'oficio', area: 'Design', horas: 33, views: 1208, retencao: 0.71, tags: ['Fotografia', 'Filme 120'],
    gancho: 'Só tenho 12 chances', legenda: 'Câmera de filme, 12 fotos por rolo. Meço a luz, respiro e só então aperto.' },
  { video: 'lucas-corre', autor: 'lucas.corre', tipo: 'pitch', area: 'Logística', horas: 8, views: 531, retencao: 0.63, tags: ['Entrega de bike', 'Rotas'],
    gancho: 'Procuro rota fixa', legenda: 'Conheço Salvador de bike, chego no horário e aviso quando atraso. Quero carteira assinada e topo mudar de cidade.' },
  { video: 'well-degrade', autor: 'well.naregua', tipo: 'oficio', area: 'Beleza', horas: 36, views: 1488, retencao: 0.77, tags: ['Degradê', 'Tesoura'],
    gancho: '“Só aparar”, ele disse', legenda: 'Máquina embaixo, tesoura em cima e mão leve na transição. Ele saiu pedindo foto.' },
  { video: 'pilha-vaga', autor: 'pilhasoftware', tipo: 'vaga', vaga: 'suporte', area: 'Vendas', horas: 72, views: 402, retencao: 0.5, tags: ['Atendimento'],
    gancho: 'Atenda da sua cozinha', legenda: 'Duas vagas remotas para quem explica com calma. Mandamos o fone e o computador.' },
  { video: 'neide-barro', autor: 'neide.barro', tipo: 'oficio', area: 'Outra', horas: 48, views: 1932, retencao: 0.84, tags: ['Torno', 'Peça utilitária'],
    gancho: 'De um bolo de barro a um vaso', legenda: 'Primeiro centraliza, depois abre, por último sobe a parede. Se apressar, entorta. Barro não aceita mentira.' },
  { video: 'felipe-deploy', autor: 'felipe.codes', tipo: 'bastidor', area: 'Tecnologia', horas: 16, views: 846, retencao: 0.69, tags: ['Node.js', 'Testes'],
    gancho: 'A cara de quando o teste passa', legenda: 'Três horas atrás de um erro que era uma vírgula. O sorriso do final é verdadeiro.' },
  { video: 'bia-preco', autor: 'bia.confeita', tipo: 'dica', area: 'Gastronomia', horas: 60, views: 2310, retencao: 0.82, tags: ['Controle de custo', 'Encomendas'],
    gancho: 'Você cobra a sua hora?', legenda: 'Some ingrediente, embalagem, gás e as suas horas. Eu passei um ano pagando para trabalhar porque esquecia a última.' },
  { video: 'rotanorte-vaga', autor: 'rotanorte', tipo: 'vaga', vaga: 'empilhadeira', area: 'Logística', horas: 96, views: 389, retencao: 0.49, tags: ['Pontualidade'],
    gancho: 'Duas toneladas, sem pressa', legenda: 'Três vagas para operar empilhadeira em Goiânia. Turno das 6h às 14h20 e curso reciclado por nossa conta.' },
  { video: 'theo-portfolio', autor: 'theo.ribeiro', tipo: 'dica', area: 'Design', horas: 80, views: 1755, retencao: 0.75, tags: ['Identidade visual', 'Figma'],
    gancho: 'Portfólio: três projetos bastam', legenda: 'Escolha os três que você faria de novo. Mostre o rascunho, a dúvida e o final. Quem contrata quer ver como você pensa.' },
  { video: 'bruna-plantao', autor: 'bruna.enf', tipo: 'pitch', area: 'Saúde', horas: 26, views: 456, retencao: 0.57, tags: ['Aferição de pressão', 'Triagem'],
    gancho: 'Seis anos de plantão', legenda: 'Agora quero trabalhar de dia. Tenho COREN ativo, prática em triagem e referência de duas chefias.' },
  { video: 'casco-vaga', autor: 'cascoestaleiro', tipo: 'vaga', vaga: 'marina', area: 'Outra', horas: 118, views: 447, retencao: 0.55, tags: ['Polimento'],
    gancho: 'Seu escritório tem essa vista?', legenda: 'Duas vagas na marina, em Itajaí. Se você nunca mexeu com barco, a gente ensina motor e casco.' },
]

const COMENTARIOS: [video: string, de: string, texto: string, horas: number][] = [
  ['davi-cafe', 'fornobento', 'Esse café combina com o nosso pão. Já viu a vaga do balcão?', 5],
  ['davi-cafe', 'bia.confeita', 'Eu levo o cupcake e você leva o café?', 4],
  ['davi-cafe', 'davi.barista', '@bia.confeita fechado. Quinta às 7h!', 3],
  ['davi-cafe', 'igor.balcao', 'Mão reta no tamper. Muita gente erra aí.', 2],
  ['bia-cupcake', 'lorena.filme', 'Posso fotografar os próximos? Aceito pagamento em cupcake.', 7],
  ['bia-cupcake', 'fornobento', 'Que vitrine bonita isso daria.', 6],
  ['bia-cupcake', 'marli.horta', 'Quarenta e oito! Eu canso só de contar.', 5],
  ['fornobento-vaga', 'davi.barista', 'Dá para sentir o cheiro daqui.', 20],
  ['fornobento-vaga', 'bia.confeita', 'Precisa ter curso ou vale a experiência?', 18],
  ['fornobento-vaga', 'fornobento', '@bia.confeita vale a experiência. O curso a gente paga.', 17],
  ['duda-make', 'well.naregua', 'As pedrinhas no lugar certo. Paciência de santo.', 9],
  ['duda-make', 'lorena.filme', 'Faz dupla comigo num ensaio?', 8],
  ['ana-estagio', 'felipe.codes', 'Quem automatiza planilha já programa. Manda para a nossa vaga!', 5],
  ['ana-estagio', 'growtech', 'Ana, a gente gostou. Olha seus recados.', 4],
  ['antonio-bancada', 'vigareformas', 'Esse corte a gente reconhece de longe.', 12],
  ['antonio-bancada', 'neide.barro', 'Trabalho limpo. Parabéns, seu Antônio.', 10],
  ['viga-vaga', 'antonio.marcenaria', 'Pagamento na sexta é outra conversa.', 40],
  ['igor-drink', 'davi.barista', 'Dá para fazer sem álcool?', 15],
  ['igor-drink', 'igor.balcao', '@davi.barista dá, com água com gás no lugar. Fica ótimo.', 14],
  ['theo-marca', 'casaaroeira', 'Gostei da ordem: papel primeiro.', 19],
  ['growtech-vaga', 'ana.souza', 'Aceita quem está mudando de área?', 9],
  ['growtech-vaga', 'growtech', '@ana.souza aceita e gosta. Manda ver!', 8],
  ['marli-horta', 'igor.balcao', 'Tem hortelã? Compro toda semana.', 14],
  ['marli-horta', 'marli.horta', '@igor.balcao tenho até demais. Pode vir.', 13],
  ['rodrigo-trilha', 'lorena.filme', 'Eu filmo também. Tenho interesse!', 9],
  ['jonas-pintura', 'antonio.marcenaria', 'Ficou novo. Nem parece que bateu.', 22],
  ['camila-aula', 'bruna.enf', 'Depois do plantão, era disso que eu precisava.', 18],
  ['lorena-analogica', 'theo.ribeiro', 'Doze fotos ensinam mais que doze mil.', 25],
  ['lucas-corre', 'fornobento', 'Lucas, temos rota fixa e bike elétrica. Dá uma olhada na vaga!', 6],
  ['well-degrade', 'duda.make', 'Todo mundo que diz “só aparar” sai assim.', 30],
  ['neide-barro', 'theo.ribeiro', 'Assisti cinco vezes. Que calma.', 40],
  ['neide-barro', 'camila.move', '“Barro não aceita mentira.” Vou levar para a aula.', 36],
  ['felipe-deploy', 'ana.souza', 'A vírgula. É sempre a vírgula.', 12],
  ['bia-preco', 'neide.barro', 'Demorei dez anos para aprender isso.', 50],
  ['bia-preco', 'rodrigo.trilhas', 'Vale para música também.', 44],
  ['theo-portfolio', 'ana.souza', 'Serve para dev também? Vou refazer o meu.', 60],
  ['casco-vaga', 'lucas.corre', 'Aceita quem vem de fora do estado?', 90],
]

/** Suba este número quando os perfis de exemplo mudarem: cada computador troca os dele ao ligar. */
const VERSAO_DEMO = 2

/** Planta os perfis de exemplo num banco novo e troca os antigos num banco que já existe. Conta de verdade fica. */
export async function prepararDemo(b: Banco, copia: string) {
  if (b.um('select 1 from usuarios')) {
    if (b.um('pragma user_version')!.user_version >= VERSAO_DEMO) return false
    b.rodar('vacuum into ?', copia)
    b.rodar('delete from usuarios where demo = 1')
  }
  await semear(b)
  return true
}

export async function semear(b: Banco) {
  const agora = Date.now()
  const senha = await cifrarSenha(randomBytes(24).toString('hex')) // ninguém entra por senha nas contas demo
  // Sorteio com semente fixa: a demonstração nasce sempre igual.
  let s = 20261226
  const sorte = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }

  b.transacao(() => {
    b.rodar(`pragma user_version = ${VERSAO_DEMO}`)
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
    const limpos = new Set([id('davi.barista'), id('ana.souza')])

    for (const g of PESSOAS) for (const [titulo, lugar, ini, fim, empresa] of g.experiencias ?? [])
      b.rodar('insert into experiencias (usuario_id, titulo, lugar, inicio, fim, empresa_id) values (?,?,?,?,?,?)', id(g.handle), titulo, lugar, ini, fim, empresa ? id(empresa) : null)
    for (const g of PESSOAS) (g.habilidades ?? []).forEach((h, i) => {
      for (const por of todos) if (por !== id(g.handle) && sorte() < 0.42 - i * 0.07) b.rodar('insert into confirmacoes values (?,?,?)', id(g.handle), normalizar(h), por)
    })

    const pares: [string, string][] = [
      ['davi.barista', 'bia.confeita'], ['davi.barista', 'fornobento'], ['davi.barista', 'igor.balcao'], ['bia.confeita', 'davi.barista'], ['fornobento', 'bia.confeita'], ['bia.confeita', 'fornobento'],
      ['ana.souza', 'felipe.codes'], ['ana.souza', 'growtech'], ['growtech', 'ana.souza'], ['felipe.codes', 'growtech'], ['theo.ribeiro', 'lorena.filme'], ['lorena.filme', 'theo.ribeiro'],
      ['antonio.marcenaria', 'vigareformas'], ['vigareformas', 'antonio.marcenaria'], ['neide.barro', 'theo.ribeiro'], ['camila.move', 'bruna.enf'], ['bruna.enf', 'camila.move'],
      ['duda.make', 'well.naregua'], ['well.naregua', 'duda.make'], ['lucas.corre', 'fornobento'], ['igor.balcao', 'marli.horta'], ['rodrigo.trilhas', 'lorena.filme'],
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
      const medida = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', arquivo], { encoding: 'utf8', windowsHide: true })
      const info = JSON.parse(medida.stdout || '{}')
      const duracao = Number(info.format?.duration) || 10
      const mudo = Number(!!info.streams && !info.streams.some((s: any) => s.codec_type === 'audio'))
      const envio = randomUUID()
      const em = agora - p.horas * HORA
      b.rodar(`insert into envios (id, usuario_id, status, video, poster, duracao, mudo, criado_em) values (?,?,'pronto',?,?,?,?,?)`, envio, id(p.autor),
        `/midia/demo/videos/${p.video}.mp4`, `/midia/demo/videos/${p.video}.jpg`, duracao, mudo, em)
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
      ['estagio-front', 'ana.souza', 'enviada', 8, null, 'Automatizei o fechamento do escritório em Python. Mostro no vídeo.'],
      ['estagio-front', 'theo.ribeiro', 'recusada', 60, 20, '', 'Buscamos mais experiência na área'],
      ['padeiro', 'bia.confeita', 'enviada', 30, null, 'Faço massa em casa há anos e já acordo às 4h.'],
      ['padeiro', 'igor.balcao', 'recusada', 40, 18, '', 'A distância até o local pesou'],
      ['balcao', 'igor.balcao', 'vista', 20, null, 'Tenho balcão cheio no currículo e topo trocar a noite pela manhã.'],
      ['balcao', 'bia.confeita', 'enviada', 14, null, 'Atendo bem e ainda levo o cupcake.'],
      ['marceneiro', 'antonio.marcenaria', 'conversa', 60, 22, 'Tenho 20 anos de serra e gosto de obra organizada.'],
      ['marceneiro', 'jonas.funilaria', 'recusada', 64, 30, '', 'Faltou um requisito obrigatório'],
      ['entrega', 'lucas.corre', 'proposta', 80, 26, 'Conheço rota fixa e topo mudar de cidade.'],
      ['empilhadeira', 'lucas.corre', 'vista', 100, null, 'Ainda não tenho o curso, mas quero tirar.'],
      ['vendas', 'duda.make', 'vista', 38, null, 'Entendo de cor e atendo o dia inteiro em pé.'],
      ['suporte', 'ana.souza', 'enviada', 26, null, 'Explico planilha para gente que odeia planilha.'],
      ['suporte', 'bruna.enf', 'vista', 90, null, 'Escuto com calma, é o meu trabalho.'],
      ['marina', 'jonas.funilaria', 'enviada', 70, null, 'Polimento de casco é parecido com o de carro.'],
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
    conversar('vigareformas', 'antonio.marcenaria', 'marceneiro', [
      ['vigareformas', 'Oi, Antônio! O time parou para ver seu corte. Consegue vir quinta às 9h?', 34],
      ['antonio.marcenaria', 'Consigo sim. Levo alguma ferramenta?', 33],
      ['vigareformas', 'Só a trena. A obra é na Rua do Príncipe, 140. Tem café.', 32],
    ])
    conversar('fornobento', 'lucas.corre', 'entrega', [
      ['fornobento', 'Lucas, a rota é sempre a mesma e a bike é nossa. Bora conversar?', 50],
      ['lucas.corre', 'Bora! Só preciso de duas semanas para me mudar.', 48],
      ['fornobento', 'Fechado. A proposta chegou aí: R$ 2.500, começando dia 12.', 5],
    ], false)
    const aviso = (para: string, tipo: string, de: string, texto: string, link: string, horas: number, lido = 0) =>
      b.rodar('insert into avisos (usuario_id, tipo, de_id, texto, link, lido, criado_em) values (?,?,?,?,?,?,?)', id(para), tipo, id(de), texto, link, lido, agora - horas * HORA)
    // Interesses: [de, para, vídeo que chamou a atenção, há quantas horas]. Quando vai e volta, é match.
    const interesses: [string, string, string | null, number][] = [
      ['bia.confeita', 'davi.barista', 'davi-cafe', 3], ['davi.barista', 'bia.confeita', 'bia-cupcake', 2.5], ['fornobento', 'davi.barista', 'davi-cafe', 4], ['igor.balcao', 'davi.barista', null, 26],
      ['growtech', 'ana.souza', 'ana-estagio', 6], ['ana.souza', 'growtech', 'growtech-vaga', 5], ['vigareformas', 'antonio.marcenaria', 'antonio-bancada', 18],
      ['fornobento', 'bia.confeita', 'bia-cupcake', 12], ['lorena.filme', 'rodrigo.trilhas', 'rodrigo-trilha', 9], ['casaaroeira', 'theo.ribeiro', 'theo-marca', 19], ['fornobento', 'lucas.corre', 'lucas-corre', 60], ['lucas.corre', 'fornobento', null, 59],
    ]
    for (const [de, para, video, horas] of interesses)
      b.rodar('insert into interesses values (?,?,?,?)', id(de), id(para), video ? posts.get(video) ?? null : null, Math.round(agora - horas * HORA))
    conversar('bia.confeita', 'davi.barista', null, [
      ['bia.confeita', 'Deu match! Meu cupcake e o seu café na mesma mesa, topa?', 2.4],
      ['davi.barista', 'Topo! Quinta de manhã eu tenho a máquina livre.', 2.2],
      ['bia.confeita', 'Fechado. Levo os de morango e você escolhe o grão.', 1.5],
    ], false)
    conversar('growtech', 'ana.souza', null, [['growtech', 'Oi, Ana! Gostamos do seu vídeo. Pode falar amanhã às 15h?', 4], ['ana.souza', 'Posso sim! Já deixei a tarde livre.', 3.5]])
    const link = (video: string) => `/v/${posts.get(video)}`
    aviso('davi.barista', 'interesse', 'fornobento', 'Forno Bento tem interesse em falar com você', '/recados?aba=interesses', 4)
    aviso('davi.barista', 'interesse', 'igor.balcao', 'Igor Batista tem interesse em falar com você', '/recados?aba=interesses', 26, 1)
    if (posts.has('davi-cafe')) {
      aviso('davi.barista', 'comentou', 'fornobento', 'Forno Bento comentou: Esse café combina com o nosso pão. Já viu a vaga do balcão?', link('davi-cafe'), 5)
      aviso('davi.barista', 'curtiu', 'marli.horta', 'Marli Schneider curtiu seu vídeo', link('davi-cafe'), 6)
      aviso('davi.barista', 'comentou', 'igor.balcao', 'Igor Batista comentou: Mão reta no tamper. Muita gente erra aí.', link('davi-cafe'), 2, 1)
    }
    aviso('davi.barista', 'seguiu', 'fornobento', 'Forno Bento começou a seguir você', '/u/fornobento', 19, 1)
    aviso('davi.barista', 'confirmou', 'igor.balcao', 'Igor Batista confirmou que você manda bem em Espresso', '/u/davi.barista', 32, 1)
    aviso('growtech', 'candidatura', 'ana.souza', 'Ana Takeda tem interesse na vaga Estágio em desenvolvimento web', `/triagem/${vagas.get('estagio-front')}`, 8)
    aviso('fornobento', 'candidatura', 'bia.confeita', 'Bia Moraes tem interesse na vaga Padeiro(a) de fermentação natural', `/triagem/${vagas.get('padeiro')}`, 30)
    aviso('fornobento', 'candidatura', 'igor.balcao', 'Igor Batista tem interesse na vaga Barista e atendimento', `/triagem/${vagas.get('balcao')}`, 20)
    aviso('vigareformas', 'candidatura', 'antonio.marcenaria', 'Antônio Brandão tem interesse na vaga Marceneiro(a) de obra', `/triagem/${vagas.get('marceneiro')}`, 60)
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
