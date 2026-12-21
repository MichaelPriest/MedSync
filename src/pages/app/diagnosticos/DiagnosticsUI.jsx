// Reuse the MedSync visual system, not Clinical domain logic or navigation.
export {
  ClinicPage as DiagnosticsPage,
  ClinicPageHeader as DiagnosticsPageHeader,
  ClinicMetricCard as DiagnosticsMetricCard,
  ClinicPanel as DiagnosticsPanel,
  ClinicStatusBadge as DiagnosticsStatusBadge,
  clinicFieldClass as diagnosticsFieldClass,
  clinicPrimaryButtonClass as diagnosticsPrimaryButtonClass,
  clinicSecondaryButtonClass as diagnosticsSecondaryButtonClass
} from '../../../components/clinica/ClinicUI'
export const diagnosticsCardClass='rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,23,42,0.045)] sm:p-5'
