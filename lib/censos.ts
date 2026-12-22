// lib/censos.ts
type Departamento = { poblacion: number; municipios: Record<string, { distritos: string[] }> };

export const CENSOS_2024: Record<string, Departamento> = {
  "Ahuachapán": {
    "poblacion": 348880,
    "municipios": {
      "Ahuachapán Centro": { "distritos": ["Ahuachapán", "Apaneca", "Concepción de Ataco", "Tacuba"] },
      "Ahuachapán Norte": { "distritos": ["Atiquizaya", "El Refugio", "San Lorenzo", "Turín"] },
      "Ahuachapán Sur": { "distritos": ["Guaymango", "Jujutla", "San Francisco Menéndez", "San Pedro Puxtla"] }
    }
  },
  "Santa Ana": {
    "poblacion": 552938,
    "municipios": {
      "Santa Ana Centro": { "distritos": ["Santa Ana"] },
      "Santa Ana Este": { "distritos": ["Coatepeque", "El Congo"] },
      "Santa Ana Norte": { "distritos": ["Masahuat", "Metapán", "Santa Rosa Guachipilín", "Texistepeque"] },
      "Santa Ana Oeste": { "distritos": ["Candelaria de La Frontera", "Chalchuapa", "El Porvenir", "San Antonio Pajonal", "San Sebastián Salitrillo", "Santiago de La Frontera"] }
    }
  },
  "Sonsonate": {
    "poblacion": 470455,
    "municipios": {
      "Sonsonate Centro": { "distritos": ["Nahulingo", "San Antonio del Monte", "Santo Domingo de Guzmán", "Sonsonate", "Sonzacate"] },
      "Sonsonate Este": { "distritos": ["Armenia", "Caluco", "Cuisnahuat", "Izalco", "San Julián", "Santa Isabel Ishuatán"] },
      "Sonsonate Norte": { "distritos": ["Juayúa", "Nahuizalco", "Salcoatitán", "Santa Catarina Masahuat"] },
      "Sonsonate Oeste": { "distritos": ["Acajutla"] }
    }
  },
  "Chalatenango": {
    "poblacion": 185930,
    "municipios": {
      "Chalatenango Centro": { "distritos": ["Agua Caliente", "Dulce Nombre de María", "El Paraíso", "La Reina", "Nueva Concepción", "San Fernando", "San Francisco Morazán", "San Rafael", "Santa Rita", "Tejutla"] },
      "Chalatenango Norte": { "distritos": ["Citalá", "La Palma", "San Ignacio"] },
      "Chalatenango Sur": { "distritos": ["Arcatao", "Azacualpa", "Cancasque", "Chalatenango", "Comalapa", "Concepción Quezaltepeque", "El Carrizal", "La Laguna", "Las Flores", "Las Vueltas", "Nombre de Jesús", "Nueva Trinidad", "Ojos de Agua", "Potonico", "San Antonio de La Cruz", "San Antonio Los Ranchos", "San Francisco Lempa", "San Isidro Labrador", "San Luis del Carmen", "San Miguel de Mercedes"] }
    }
  },
  "La Libertad": {
    "poblacion": 765879,
    "municipios": {
      "La Libertad Centro": { "distritos": ["Ciudad Arce", "San Juan Opico"] },
      "La Libertad Costa": { "distritos": ["Chiltiupán", "Jicalapa", "La Libertad", "Tamanique", "Teotepeque"] },
      "La Libertad Este": { "distritos": ["Antiguo Cuscatlán", "Huizúcar", "Nuevo Cuscatlán", "San José Villanueva", "Zaragoza"] },
      "La Libertad Norte": { "distritos": ["Quezaltepeque", "San Matías", "San Pablo Tacachico"] },
      "La Libertad Oeste": { "distritos": ["Colón", "Jayaque", "Sacacoyo", "Talnique", "Tepecoyo"] },
      "La Libertad Sur": { "distritos": ["Comasagua", "Santa Tecla"] }
    }
  },
  "San Salvador": {
    "poblacion": 1563371,
    "municipios": {
      "San Salvador Centro": { "distritos": ["Ayutuxtepeque", "Ciudad Delgado", "Cuscatancingo", "Mejicanos", "San Salvador"] },
      "San Salvador Este": { "distritos": ["Ilopango", "San Martín", "Soyapango", "Tonacatepeque"] },
      "San Salvador Norte": { "distritos": ["Aguilares", "El Paisnal", "Guazapa"] },
      "San Salvador Oeste": { "distritos": ["Apopa", "Nejapa"] },
      "San Salvador Sur": { "distritos": ["Panchimalco", "Rosario de Mora", "San Marcos", "Santiago Texacuangos", "Santo Tomás"] }
    }
  },
  "Cuscatlán": {
    "poblacion": 244901,
    "municipios": {
      "Cuscatlán Norte": { "distritos": ["Oratorio de Concepción", "San Bartolomé Perulapía", "San José Guayabal", "San Pedro Perulapán", "Suchitoto"] },
      "Cuscatlán Sur": { "distritos": ["Candelaria", "Cojutepeque", "El Carmen", "El Rosario", "Monte San Juan", "San Cristobal", "San Rafael Cedros", "San Ramón", "Santa Cruz Analquito", "Santa Cruz Michapa", "Tenancingo"] }
    }
  },
  "La Paz": {
    "poblacion": 318374,
    "municipios": {
      "La Paz Centro": { "distritos": ["El Rosario", "Jerusalén", "Mercedes La Ceiba", "Paraíso de Osorio", "San Antonio Masahuat", "San Emigdio", "San Juan Tepezontes", "San Luis La Herradura", "San Miguel Tepezontes", "San Pedro Nonualco", "Santa María Ostuma", "Santiago Nonualco"] },
      "La Paz Este": { "distritos": ["San Juan Nonualco", "San Rafael Obrajuelo", "Zacatecoluca"] },
      "La Paz Oeste": { "distritos": ["Cuyultitán", "Olocuilta", "San Francisco Chinameca", "San Juan Talpa", "San Luis Talpa", "San Pedro Masahuat", "Tapalhuaca"] }
    }
  },
  "Cabañas": {
    "poblacion": 143049,
    "municipios": {
      "Cabañas Este": { "distritos": ["Villa Dolores", "Guacotecti", "San Isidro", "Sensuntepeque", "Victoria"] },
      "Cabañas Oeste": { "distritos": ["Cinquera", "Ilobasco", "Jutiapa", "Tejutepeque"] }
    }
  },
  "San Vicente": {
    "poblacion": 161857,
    "municipios": {
      "San Vicente Norte": { "distritos": ["Apastepeque", "San Esteban Catarina", "San Ildefonso", "San Lorenzo", "San Sebastián", "Santa Clara", "Santo Domingo"] },
      "San Vicente Sur": { "distritos": ["Guadalupe", "San Cayetano Istepeque", "San Vicente", "Tecoluca", "Tepetitán", "Verapaz"] }
    }
  },
  "Usulután": {
    "poblacion": 325494,
    "municipios": {
      "Usulután Este": { "distritos": ["California", "Concepción Batres", "Ereguayquín", "Jucuarán", "Ozatlán", "San Dionisio", "Santa Elena", "Santa María", "Tecapán", "Usulután"] },
      "Usulután Norte": { "distritos": ["Alegría", "Berlín", "El Triunfo", "Estanzuelas", "Jucuapa", "Mercedes Umaña", "Nueva Granada", "San Buena Ventura", "Santiago de María"] },
      "Usulután Oeste": { "distritos": ["Jiquilisco", "Puerto El Triunfo", "San Agustín", "San Francisco Javier"] }
    }
  },
  "San Miguel": {
    "poblacion": 447634,
    "municipios": {
      "San Miguel Centro": { "distritos": ["Chirilagua", "Comacarán", "Moncagua", "Quelepa", "San Miguel", "Uluazapa"] },
      "San Miguel Norte": { "distritos": ["Carolina", "Chapeltique", "Ciudad Barrios", "Nuevo Edén de San Juan", "San Antonio", "San Gerardo", "San Luis de La Reina", "Sesori"] },
      "San Miguel Oeste": { "distritos": ["Chinameca", "El Tránsito", "Lolotique", "Nueva Guadalupe", "San Jorge", "San Rafael Oriente"] }
    }
  },
  "Morazán": {
    "poblacion": 169784,
    "municipios": {
      "Morazán Norte": { "distritos": ["Arambala", "Cacaopera", "Corinto", "El Rosario", "Joateca", "Jocoaitique", "Meanguera", "Perquín", "San Fernando", "San Isidro", "Torola"] },
      "Morazán Sur": { "distritos": ["Chilanga", "Delicias de Concepción", "El Divisadero", "Gualococti", "Guatajiagua", "Jocoro", "Lolotiquillo", "Osicala", "San Carlos", "San Francisco Gotera", "San Simón", "Sensembra", "Sociedad", "Yamabal", "Yoloaiquín"] }
    }
  },
  "La Unión": {
    "poblacion": 224375,
    "municipios": {
      "La Unión Norte": { "distritos": ["Anamorós", "Bolívar", "Concepción de Oriente", "El Sauce", "Lislique", "Nueva Esparta", "Pasaquina", "Polorós", "San José", "Santa Rosa de Lima"] },
      "La Unión Sur": { "distritos": ["Conchagua", "El Carmen", "Intipucá", "La Unión", "Meanguera del Golfo", "San Alejo", "Yayantique", "Yucuaiquín"] }
    }
  }
};