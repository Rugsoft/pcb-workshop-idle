/**
 * Neutral Spanish UI copy. Every player-facing string lives here; game code
 * must render text through `t(key, params)` so future languages are additive.
 */
export const ES_STRINGS = {
  'app.title': 'PCB Workshop Idle',

  // HUD.
  'hud.money': 'Dinero',
  'hud.rate': 'Ritmo: {value}',
  'hud.rd': 'I+D',
  'hud.stability': 'Estabilidad',
  'hud.stage': 'Etapa',
  'hud.patents': 'Patentes',

  // Tabs.
  'tab.workshop': 'Taller',
  'tab.upgrades': 'Mejoras',
  'tab.research': 'I+D',
  'tab.prestige': 'Prestigio',

  // Workshop panel.
  'workshop.buy': 'Comprar',
  'workshop.owned': 'En posesión: {count}',
  'workshop.cost': 'Costo: {value}',
  'workshop.locked': 'Se desbloquea en la Etapa {stage}',

  // Contracts.
  'order.title': 'Pedido activo',
  'order.progress': '{produced} / {target} placas',
  'order.minStability': 'Estabilidad mínima: {value}',
  'order.claim': 'Reclamar',
  'order.none': 'No quedan pedidos pendientes',

  // Prestige.
  'prestige.pending': 'Patentes pendientes: {value}',
  'prestige.trigger': 'Patentar arquitectura',
  'prestige.locked': 'Se requiere la Etapa 3 para prestigiar',
  'prestige.count': 'Prestigios: {count}',

  // Offline summary.
  'offline.title': 'Ganancias fuera de línea',
  'offline.elapsed': 'Tiempo ausente: {value}',
  'offline.money': 'Dinero ganado: {value}',
  'offline.boards': 'Placas vendidas: {value}',
  'offline.rd': 'I+D obtenida: {value}',
  'offline.capped': 'El tiempo se limitó a 4 horas.',
  'offline.confirm': 'Continuar',

  // Settings and backups.
  'settings.title': 'Opciones',
  'settings.volume': 'Volumen',
  'settings.muted': 'Silenciar',
  'settings.save': 'Guardar ahora',
  'settings.export': 'Copiar respaldo',
  'settings.import': 'Importar respaldo',
  'settings.importPlaceholder': 'Pega aquí el respaldo en Base64',
  'settings.reset': 'Reiniciar partida',
  'settings.resetConfirm': 'Se perderá el progreso de esta partida.',
  'settings.cancel': 'Cancelar',
  'error.invalidSave': 'El respaldo no es válido.',
  'error.importFailed': 'No se pudo importar el respaldo.',
  'common.close': 'Cerrar',

  // Stages.
  'stage.1.name': 'Escritorio casero',
  'stage.1.description': 'Un soldador, una protoboard y muchas ganas de armar circuitos.',
  'stage.2.name': 'Taller equipado',
  'stage.2.description': 'Banco con fuente regulada, osciloscopio y CNC de escritorio.',
  'stage.3.name': 'Mini línea SMD',
  'stage.3.description': 'Esténcil de pasta, pick-and-place y horno de reflujo.',

  // Stage 1 stations.
  'station.component_tray.name': 'Bandeja de componentes',
  'station.component_tray.description':
    'Organizador de resistencias y capacitores que arma circuitos simples.',
  'station.dual_iron_rig.name': 'Soporte de doble hierro',
  'station.dual_iron_rig.description':
    'Dos soldadores con soporte: más manos para el trabajo repetitivo.',
  'station.breadboard_jig.name': 'Banco de protoboard',
  'station.breadboard_jig.description':
    'Plantilla de prototipado que acelera los ensambles básicos.',

  // Stage 2 stations.
  'station.pcb_etch_tank.name': 'Cuba de grabado',
  'station.pcb_etch_tank.description': 'Graba pistas de cobre en placas perforadas.',
  'station.bench_oscilloscope.name': 'Osciloscopio de banco',
  'station.bench_oscilloscope.description': 'Mide señales y genera puntos de I+D.',
  'station.desktop_cnc.name': 'CNC de escritorio',
  'station.desktop_cnc.description': 'Taladra y fresa placas perforadas en serie.',

  // Stage 3 stations.
  'station.paste_stencil.name': 'Esténcil de pasta',
  'station.paste_stencil.description': 'Aplica pasta de soldar sobre las almohadillas.',
  'station.pick_and_place.name': 'Pick-and-place',
  'station.pick_and_place.description': 'Coloca componentes SMD a alta velocidad.',
  'station.reflow_oven.name': 'Horno de reflujo',
  'station.reflow_oven.description': 'Funde la pasta y fija los componentes.',

  // Click upgrades.
  'upgrade.solder_tips.name': 'Puntas de soldadura',
  'upgrade.solder_tips.description': 'Puntas de mejor calidad: +50% de placas por clic.',
  'upgrade.helping_hands.name': 'Manos auxiliares',
  'upgrade.helping_hands.description': 'Pinzas de tercera mano: duplica las placas por clic.',
  'upgrade.magnifier_lamp.name': 'Lámpara con lupa',
  'upgrade.magnifier_lamp.description':
    'Luz y aumento para piezas finas: triplica las placas por clic.',

  // Station upgrades.
  'upgrade.workshop_toolkit.name': 'Kit de taller',
  'upgrade.workshop_toolkit.description':
    'Herramientas de precisión: +25% de producción en todas las estaciones.',
  'upgrade.pneumatic_feeders.name': 'Alimentadores neumáticos',
  'upgrade.pneumatic_feeders.description': 'Duplican la producción del pick-and-place.',
  'upgrade.conveyor_tuning.name': 'Calibración de cinta',
  'upgrade.conveyor_tuning.description':
    'Optimiza el transporte de placas: +75% de producción global.',

  // Sale value upgrades.
  'upgrade.copper_alloy.name': 'Aleación de cobre',
  'upgrade.copper_alloy.description': 'Pistas más conductivas: +20% al valor de cada placa.',
  'upgrade.gold_contacts.name': 'Contactos dorados',
  'upgrade.gold_contacts.description': 'Conectores bañados en oro: +50% al valor de cada placa.',

  // Stability upgrades.
  'upgrade.heatsink_pack.name': 'Kit de disipadores',
  'upgrade.heatsink_pack.description': 'Disipadores para puntos calientes: +18 de refrigeración.',
  'upgrade.bench_fan.name': 'Ventilador de banco',
  'upgrade.bench_fan.description': 'Flujo de aire constante: +60 de refrigeración.',
  'upgrade.regulated_psu.name': 'Fuente regulada',
  'upgrade.regulated_psu.description': 'Alimentación estable y silenciosa: +180 de refrigeración.',
  'upgrade.optical_qa.name': 'Inspección óptica',
  'upgrade.optical_qa.description': 'Cámara de control de calidad: +600 de refrigeración.',

  // Research tree.
  'research.unlock_stage_2.name': 'Ampliar el taller',
  'research.unlock_stage_2.description':
    'Inversión para habilitar la Etapa 2: taller equipado.',
  'research.transistor_mini.name': 'Transistores mini',
  'research.transistor_mini.description': 'Componentes SMD: +40% al valor de las placas.',
  'research.oscilloscope_analytics.name': 'Analítica de osciloscopio',
  'research.oscilloscope_analytics.description':
    'Mediciones automáticas: +50% de generación de I+D.',
  'research.unlock_stage_3.name': 'Línea SMD',
  'research.unlock_stage_3.description': 'Habilita la Etapa 3 con una mini línea de montaje.',
  'research.smd_yield_opt.name': 'Rendimiento SMD',
  'research.smd_yield_opt.description': 'Perfil de reflujo ajustado: +250 de refrigeración.',
  'research.patent_blueprint.name': 'Plano de patente',
  'research.patent_blueprint.description': 'Documentación de la arquitectura: +50% de patentes.',

  // Contracts.
  'order.order_first_batch.name': 'Primer lote',
  'order.order_first_batch.description':
    'Fabricar 250 placas con estabilidad mínima del 60%.',
  'order.order_led_panels.name': 'Paneles LED',
  'order.order_led_panels.description':
    'Fabricar 1.200 placas con estabilidad mínima del 70%.',
  'order.order_sensor_module.name': 'Módulo sensor',
  'order.order_sensor_module.description':
    'Fabricar 5.000 placas con estabilidad mínima del 75%.',
  'order.order_audio_amp.name': 'Amplificador de audio',
  'order.order_audio_amp.description':
    'Fabricar 20.000 placas con estabilidad mínima del 80%.',
  'order.order_motor_driver.name': 'Driver de motor',
  'order.order_motor_driver.description':
    'Fabricar 90.000 placas con estabilidad mínima del 82%.',
  'order.order_power_supply.name': 'Fuente de alimentación',
  'order.order_power_supply.description':
    'Fabricar 400.000 placas con estabilidad mínima del 85%.',
  'order.order_control_board.name': 'Placa de control',
  'order.order_control_board.description':
    'Fabricar 1.800.000 placas con estabilidad mínima del 88%.',
  'order.order_production_run.name': 'Corrida de producción',
  'order.order_production_run.description':
    'Fabricar 8.000.000 placas con estabilidad mínima del 90%.',

  // Prestige upgrades.
  'prestige.auto_claim_orders.name': 'Reclamo automático',
  'prestige.auto_claim_orders.description': 'Los pedidos completados se reclaman solos.',
  'prestige.starting_capital.name': 'Capital inicial',
  'prestige.starting_capital.description':
    'Cada nueva partida empieza con 5.000 de dinero.',
  'prestige.elite_stations.name': 'Estaciones de élite',
  'prestige.elite_stations.description': 'Todas las estaciones producen el doble.',
  'prestige.precision_qc.name': 'Control de calidad de precisión',
  'prestige.precision_qc.description':
    '+400 de capacidad de refrigeración permanente.',
  'prestige.patent_multiplier_boost.name': 'Patentes reforzadas',
  'prestige.patent_multiplier_boost.description':
    'Duplica el efecto de las patentes sobre la producción.',
} as const;
