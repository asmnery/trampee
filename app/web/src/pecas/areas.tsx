import {
  BooksIcon, BriefcaseIcon, CalendarDotsIcon, ClipboardTextIcon, CodeIcon, FactoryIcon, ForkKnifeIcon, HardHatIcon, HeartbeatIcon, LightbulbIcon, LightningIcon, MegaphoneIcon,
  PaintBrushIcon, PuzzlePieceIcon, RocketLaunchIcon, ScissorsIcon, StorefrontIcon, TruckIcon, TShirtIcon, UserFocusIcon, type Icon,
} from '@phosphor-icons/react'
import type { Area, Aura, TipoPost } from '../../../shared/dominio.ts'

/** Cada área tem o seu desenho e a sua cor, na busca e em qualquer lugar que mostre a área. */
export const CARA_DA_AREA: Record<Area, [Icon, Aura]> = {
  Gastronomia: [ForkKnifeIcon, 'laranja'], Elétrica: [LightningIcon, 'amarelo'], Indústria: [FactoryIcon, 'azul'], Construção: [HardHatIcon, 'ciano'],
  Logística: [TruckIcon, 'verde'], Saúde: [HeartbeatIcon, 'vermelho'], Beleza: [ScissorsIcon, 'rosa'], Moda: [TShirtIcon, 'lima'],
  Tecnologia: [CodeIcon, 'azul'], Design: [PaintBrushIcon, 'rosa'], Marketing: [MegaphoneIcon, 'laranja'], Vendas: [StorefrontIcon, 'verde'],
  Administração: [ClipboardTextIcon, 'lima'], Educação: [BooksIcon, 'amarelo'], Outra: [BriefcaseIcon, 'ciano'],
}
/** As seis categorias, com as mesmas cores do site. */
export const CARA_DO_TIPO: Record<TipoPost, [Icon, Aura]> = {
  pitch: [UserFocusIcon, 'ciano'], oficio: [RocketLaunchIcon, 'lima'], dica: [LightbulbIcon, 'rosa'],
  vaga: [BriefcaseIcon, 'azul'], freela: [PuzzlePieceIcon, 'verde'], bastidor: [CalendarDotsIcon, 'laranja'],
}
