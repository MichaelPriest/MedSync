export const TISS_SCHEMA_DEFINITIONS = {
  '3.05.00': {
    communicationPackage: '030500',
    schemaVersion: '3.05.00',
    schemaToken: 'V3_05_00',
    simpleTypes: 'tissSimpleTypesV3_04_02.xsd',
    complexTypes: 'tissComplexTypesV3_04_02.xsd',
    guias: 'tissGuiasV3_05_00.xsd',
    root: 'tissV3_05_00.xsd',
    webServices: 'tissWebServicesV3_05_00.xsd',
    wsdlToken: 'V3_05_00',
  },
  '4.00.00': {
    communicationPackage: '040000',
    schemaVersion: '4.00.00',
    schemaToken: 'V4_00_00',
    simpleTypes: 'tissSimpleTypesV4_00_00.xsd',
    complexTypes: 'tissComplexTypesV4_00_00.xsd',
    guias: 'tissGuiasV4_00_00.xsd',
    root: 'tissV4_00_00.xsd',
    webServices: 'tissWebServicesV4_00_00.xsd',
    wsdlToken: 'V4_00_00',
  },
  '4.00.01': {
    communicationPackage: '040001',
    schemaVersion: '4.00.01',
    schemaToken: 'V4_00_01',
    simpleTypes: 'tissSimpleTypesV4_00_01.xsd',
    complexTypes: 'tissComplexTypesV4_00_01.xsd',
    guias: 'tissGuiasV4_00_01.xsd',
    root: 'tissV4_00_01.xsd',
    webServices: 'tissWebServicesV4_00_01.xsd',
    wsdlToken: 'V4_00_01',
  },
  '4.01.00': {
    communicationPackage: '040100',
    schemaVersion: '4.01.00',
    schemaToken: 'V4_01_00',
    simpleTypes: 'tissSimpleTypesV4_01_00.xsd',
    complexTypes: 'tissComplexTypesV4_01_00.xsd',
    guias: 'tissGuiasV4_01_00.xsd',
    root: 'tissV4_01_00.xsd',
    webServices: 'tissWebServicesV4_01_00.xsd',
    wsdlToken: 'V4_01_00',
  },
  '4.02.00': {
    communicationPackage: '040200',
    schemaVersion: '4.02.00',
    schemaToken: 'V4_02_00',
    simpleTypes: 'tissSimpleTypesV4_02_00.xsd',
    complexTypes: 'tissComplexTypesV4_02_00.xsd',
    guias: 'tissGuiasV4_02_00.xsd',
    root: 'tissV4_02_00.xsd',
    webServices: 'tissWebServicesV4_02_00.xsd',
    wsdlToken: 'V4_02_00',
  },
  '4.03.00': {
    communicationPackage: '040300',
    schemaVersion: '4.03.00',
    schemaToken: 'V4_03_00',
    simpleTypes: 'tissSimpleTypesV4_03_00.xsd',
    complexTypes: 'tissComplexTypesV4_03_00.xsd',
    guias: 'tissGuiasV4_03_00.xsd',
    root: 'tissV4_03_00.xsd',
    webServices: 'tissWebServicesV4_03_00.xsd',
    wsdlToken: 'V4_03_00',
  },
} as const

export type TissCommunicationVersion = keyof typeof TISS_SCHEMA_DEFINITIONS

export const schemaDefinitionForVersion = (version: string) => (
  TISS_SCHEMA_DEFINITIONS[version as TissCommunicationVersion] || null
)

export const publicTissSchemaCatalog = () => Object.entries(TISS_SCHEMA_DEFINITIONS).map(([version, definition]) => ({
  version,
  ...definition,
  xsdFiles: [
    definition.simpleTypes,
    definition.complexTypes,
    definition.guias,
    definition.root,
    definition.webServices,
    'tissAssinaturaDigital_v1.01.xsd',
    'xmldsig-core-schema.xsd',
  ],
}))
