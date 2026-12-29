/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Vehicle,
  TaxRecord,
  FuelLog,
  OperationalFinance,
  DriverTimesheet,
  MaintenanceRecord,
  Driver,
  GoogleSheetsConfig,
  FinancialAccount,
  NotificationConfig,
  NonRentalIncomeCategory,
  PaymentMethod,
  ServiceTypeReference,
  SimClassReference,
  UserRole,
  UserAccount,
  ActivityLog,
  ActivityLogModule,
  ActivityActionType,
  AuthSession,
  CompanyDeposit,
  EquipmentCashFlow,
  DriverPocketCashFlow,
  TripSheet,
  EquipmentSupplier,
  ExpenseCategoryReference,
  AdminStaff,
  DepositTopUpRecord,
  CompanyDepositRequest,
  SparepartInventoryItem,
  SparepartStockMovement
} from './types';
import {
  loadStoredData,
  saveStoredData,
  AppStoredData,
  loadGoogleSheetsConfig,
  saveGoogleSheetsConfig,
  syncToGoogleAppsScript,
  fetchAppDataFromGAS,
  saveStoredUserRole,
  saveStoredNonRentalCategories,
  saveStoredPaymentMethods,
  saveStoredServiceTypes,
  saveStoredSimClasses,
  saveStoredUserAccounts,
  saveStoredActivityLogs,
  saveStoredCompanyDeposits,
  clearStoredActivityLogs,
  getStoredAuthSession,
  saveStoredAuthSession,
  getStoredIsLocked,
  saveStoredIsLocked,
  getStoredLastTab,
  saveStoredLastTab,
  saveStoredEquipment,
  saveStoredPocketFlows,
  saveStoredTripSheets,
  saveStoredEquipmentSuppliers,
  saveStoredExpenseCategories,
  saveStoredAdminStaff,
  saveStoredDepositTopUpHistory,
  saveStoredDepositRequests,
  saveStoredSparepartInventory,
  saveStoredSparepartMovements,
  isRunningInGAS,
  stripDummyRecords,
  markRecordDeleted,
  unmarkRecordDeleted,
  mergeLocalWithCloudArray,
  registerPendingMutation,
  clearPendingMutation,
  stampRecordTimestamps
} from './utils/storage';
import { generateAppNotifications } from './utils/notificationEngine';
import { formatRupiah } from './utils/formatters';
import { isTabPermitted, getRoleMeta, normalizeAllowedModules, getDefaultModulesForRole } from './utils/permissions';
import { getCurrentLoggedInCashier } from './utils/slipPrint';

// Layout & Navigation Components
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { BottomNav } from './components/Navigation/BottomNav';

// Auth Components
import { LoginScreen } from './components/Auth/LoginScreen';
import { LockScreen } from './components/Auth/LockScreen';
import { UserProfileModal } from './components/Auth/UserProfileModal';

// Tab Views
import { DashboardOverview } from './components/Dashboard/DashboardOverview';
import { VehicleList } from './components/Vehicles/VehicleList';
import { VehicleDetailModal } from './components/Vehicles/VehicleDetailModal';
import { TaxManager } from './components/Tax/TaxManager';
import { FuelLogManager } from './components/Fuel/FuelLogManager';
import { FinanceManager } from './components/Finance/FinanceManager';
import { DriverPocketMoneyManager } from './components/Finance/DriverPocketMoneyManager';
import { EquipmentCashFlowManager } from './components/Finance/EquipmentCashFlowManager';
import { TimesheetManager } from './components/Timesheet/TimesheetManager';
import { TripSheetManager } from './components/TripSheet/TripSheetManager';
import { MaintenanceManager } from './components/Maintenance/MaintenanceManager';
import { SparepartInventoryManager } from './components/Inventory/SparepartInventoryManager';
import { DriverManager } from './components/Drivers/DriverManager';
import { ReportsAnalytics } from './components/Reports/ReportsAnalytics';
import { MasterDataHub } from './components/MasterData/MasterDataHub';
import { PaymentMethodManager } from './components/MasterData/PaymentMethodManager';
import { ServiceTypeManager } from './components/MasterData/ServiceTypeManager';
import { SimClassManager } from './components/MasterData/SimClassManager';
import { NonRentalIncomeManager } from './components/MasterData/NonRentalIncomeManager';
import { UserManager } from './components/Users/UserManager';
import { ActivityLogManager } from './components/Logs/ActivityLogManager';

// Modals
import { AppsScriptDeployModal, DeployModalTab } from './components/AppsScript/AppsScriptDeployModal';
import { NotificationConfigModal } from './components/Notifications/NotificationConfigModal';
import { NotificationCenterPanel } from './components/Notifications/NotificationCenterPanel';
import { RolePermissionsModal } from './components/Common/RolePermissionsModal';
import { CenterCrudDialogHub } from './components/Common/CenterCrudDialogHub';
import { showCenterCrudNotification } from './utils/dialogService';
import { ShieldAlert, ArrowLeft, Lock } from 'lucide-react';

export function App() {
  // Authentication & Session State (Persist across page reload until explicit logout)
  const [authSession, setAuthSession] = useState<AuthSession | null>(() => getStoredAuthSession());
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const s = getStoredAuthSession();
    return s ? getStoredIsLocked() : false;
  });
  const [isUserProfileModalOpen, setIsUserProfileModalOpen] = useState<boolean>(false);

  // Navigation State (Restore exact last visited page across reloads)
  const [currentTab, setCurrentTab] = useState<string>(() => getStoredLastTab() || 'dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // User Role & Account State
  const [userRole, setUserRole] = useState<UserRole>(() => getStoredAuthSession()?.userRole || 'owner');
  const [currentUserId, setCurrentUserId] = useState<string>(() => getStoredAuthSession()?.userId || 'USR-001');
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [isRoleMatrixModalOpen, setIsRoleMatrixModalOpen] = useState<boolean>(false);

  // Core Data States
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [taxes, setTaxes] = useState<TaxRecord[]>([]);
  const [fuelLogs, setFuelLogs] = useState<FuelLog[]>([]);
  const [finances, setFinances] = useState<OperationalFinance[]>([]);
  const [timesheets, setTimesheets] = useState<DriverTimesheet[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRecord[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [accounts, setAccounts] = useState<FinancialAccount[]>([]);
  const [companyDeposits, setCompanyDeposits] = useState<CompanyDeposit[]>([]);
  const [equipmentList, setEquipmentList] = useState<EquipmentCashFlow[]>([]);
  const [pocketFlows, setPocketFlows] = useState<DriverPocketCashFlow[]>([]);
  const [tripSheets, setTripSheets] = useState<TripSheet[]>([]);
  const [nonRentalCategories, setNonRentalCategories] = useState<NonRentalIncomeCategory[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [serviceTypes, setServiceTypes] = useState<ServiceTypeReference[]>([]);
  const [simClasses, setSimClasses] = useState<SimClassReference[]>([]);
  const [suppliers, setSuppliers] = useState<EquipmentSupplier[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategoryReference[]>([]);
  const [adminStaff, setAdminStaff] = useState<AdminStaff[]>([]);
  const [depositTopUps, setDepositTopUps] = useState<DepositTopUpRecord[]>([]);
  const [depositRequests, setDepositRequests] = useState<CompanyDepositRequest[]>([]);
  const [sparepartInventory, setSparepartInventory] = useState<SparepartInventoryItem[]>([]);
  const [sparepartMovements, setSparepartMovements] = useState<SparepartStockMovement[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [notifConfig, setNotifConfig] = useState<NotificationConfig>({
    taxAlertDaysBefore: 30,
    serviceAlertKmBefore: 1000,
    serviceAlertDaysBefore: 14,
    fuelReminderDays: 3,
    enableTaxAlerts: true,
    enableServiceAlerts: true,
    enableFuelAlerts: true,
    enableEmailAlerts: true,
    recipientEmail: 'operasional@fleetops.co.id'
  });
  const [gasConfig, setGasConfig] = useState<GoogleSheetsConfig>({ isConnected: false });

  // Modal States
  const [selectedVehicleForDetail, setSelectedVehicleForDetail] = useState<Vehicle | null>(null);
  const [isDeployModalOpen, setIsDeployModalOpen] = useState<boolean>(false);
  const [deployModalInitialTab, setDeployModalInitialTab] = useState<DeployModalTab>('kode');
  const [isNotifConfigOpen, setIsNotifConfigOpen] = useState<boolean>(false);
  const [isNotifPanelOpen, setIsNotifPanelOpen] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const pendingMutationsRef = useRef<number>(0);
  const mutationVersionRef = useRef<number>(0);
  const lastAutoPushTimeRef = useRef<number>(0);
  const mutationQueueRef = useRef<Promise<void>>(Promise.resolve());
  const latestAppDataRef = useRef<AppStoredData | null>(null);
  const pullFromGasRef = useRef<(silent?: boolean, forceRefresh?: boolean) => Promise<boolean>>(async () => false);

  const hasInitializedLocalRef = useRef<boolean>(false);

  // Keep latest state snapshot in a ref so async sync/CRUD callbacks never read stale render closures
  latestAppDataRef.current = {
    vehicles,
    taxes,
    fuelLogs,
    finances,
    timesheets,
    maintenance,
    drivers,
    accounts,
    companyDeposits,
    notifConfig,
    nonRentalCategories,
    paymentMethods,
    serviceTypes,
    simClasses,
    userRole,
    users,
    activityLogs,
    equipment: equipmentList,
    pocketFlows,
    tripSheets,
    suppliers,
    expenseCategories,
    adminStaff,
    depositTopUps,
    depositRequests,
    sparepartInventory,
    sparepartMovements
  };

  // Persist current active page so reloading the browser returns to the exact same page
  useEffect(() => {
    if (currentTab) {
      saveStoredLastTab(currentTab);
    }
  }, [currentTab]);

  const applyCloudData = (d: any) => {
    if (!d || typeof d !== 'object') return;
    const localCurrent: AppStoredData =
      hasInitializedLocalRef.current && latestAppDataRef.current
        ? latestAppDataRef.current
        : loadStoredData();

    // Extract any fallback master data carrier records stored in auditLogs (for backward compatibility with older GAS deployments)
    const fallbackMasterMap: Record<string, any[]> = {};
    if (Array.isArray(d.auditLogs)) {
      for (const rawLog of d.auditLogs) {
        if (rawLog && typeof rawLog.id === 'string' && rawLog.id.startsWith('__SYS_MASTER_SYNC_')) {
          const modKey = rawLog.moduleKey || rawLog.id.replace('__SYS_MASTER_SYNC_', '').replace(/__$/, '');
          if (modKey && Array.isArray(rawLog.records)) {
            fallbackMasterMap[modKey] = rawLog.records;
          }
        }
      }
    }

    const resolveCloudMasterArray = (key: string): any[] => {
      const direct = (d as any)[key];
      if (Array.isArray(direct) && direct.length > 0) return direct;
      if (Array.isArray(fallbackMasterMap[key])) return fallbackMasterMap[key];
      if (Array.isArray(direct)) return direct;
      return [];
    };

    const unsyncedPayload: Record<string, any[]> = {};
    const unsyncedMasterBackups: Record<string, any[]> = {};

    // 1. Vehicles (Master Kendaraan)
    if (Array.isArray(d.vehicles)) {
      const normalizedCloudVehicles = stripDummyRecords<Vehicle>(d.vehicles, 'VH').map((v: any, idx: number) => ({
        ...v,
        id: String(v.id || `VH-ROW-${idx + 1}`).trim(),
        nopol: v.nopol || v.plateNumber || '-',
        brand: v.brand || '-',
        model: v.model || '',
        type: v.type || v.model || 'Dump Truck',
        year: Number(v.year) || new Date().getFullYear(),
        fuelType: v.fuelType || 'Bio Solar',
        ownerCompany: v.ownerCompany || v.companyName || 'PT Transindo Logistik',
        currentOdometer: Number(v.currentOdometer ?? v.odometer ?? v.lastOdometer ?? 0),
        assignedDriver: v.assignedDriver || v.driverName || '-',
        status: v.status || 'active',
        stnk1YearDate: v.stnk1YearDate || '',
        stnk5YearDate: v.stnk5YearDate || '',
        kirDate: v.kirDate || '',
        targetKmPerLiter: Number(v.targetKmPerLiter) || 5.0,
        capacityTon: Number(v.capacityTon) || 10
      }));
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<Vehicle>(localCurrent.vehicles, normalizedCloudVehicles, 'VH');
      setVehicles(merged);
      saveStoredData({ vehicles: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.vehicles = unsyncedLocal;
    }

    // 2. Taxes (Pajak & Legalitas)
    if (Array.isArray(d.taxes)) {
      const normalizedCloudTaxes = stripDummyRecords<TaxRecord>(d.taxes, 'TAX').map((t: any, idx: number) => ({
        ...t,
        id: String(t.id || `TAX-ROW-${idx + 1}`).trim(),
        nopol: t.nopol || '-',
        documentType: t.documentType || t.taxType || 'Pajak Tahunan STNK',
        dueDate: t.dueDate || '',
        amount: Number(t.amount ?? t.estimatedCost ?? 0),
        status: t.status || 'due_soon'
      }));
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<TaxRecord>(localCurrent.taxes, normalizedCloudTaxes, 'TAX');
      setTaxes(merged);
      saveStoredData({ taxes: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.taxes = unsyncedLocal;
    }

    // 3. Fuel Logs (Konsumsi Solar)
    if (Array.isArray(d.fuelLogs)) {
      const normalizedCloudFuel = stripDummyRecords<FuelLog>(d.fuelLogs, 'BBM').map((f: any, idx: number) => ({
        ...f,
        id: String(f.id || `BBM-ROW-${idx + 1}`).trim(),
        nopol: f.nopol || '-',
        driverName: f.driverName || '-',
        volumeLiters: Number(f.volumeLiters ?? f.liters ?? 0),
        pricePerLiter: Number(f.pricePerLiter ?? 0),
        totalCost: Number(f.totalCost ?? 0),
        odometer: Number(f.odometer ?? 0),
        fuelStation: f.fuelStation || f.stationName || 'SPBU'
      }));
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<FuelLog>(localCurrent.fuelLogs, normalizedCloudFuel, 'BBM');
      setFuelLogs(merged);
      saveStoredData({ fuelLogs: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.fuelLogs = unsyncedLocal;
    }

    // 4. Finances (Buku Kas Operasional)
    if (Array.isArray(d.finances)) {
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<OperationalFinance>(localCurrent.finances, d.finances, 'FIN');
      setFinances(merged);
      saveStoredData({ finances: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.finances = unsyncedLocal;
    }

    // 5. Accounts (Master Rekening Perusahaan)
    if (Array.isArray(d.accounts)) {
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<FinancialAccount>(localCurrent.accounts, d.accounts, 'ACC');
      setAccounts(merged);
      saveStoredData({ accounts: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.accounts = unsyncedLocal;
    }

    // 6. Company Deposits (Master Perusahaan Pemberi Deposit)
    if (Array.isArray((d as any).companyDeposits)) {
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<CompanyDeposit>(
        localCurrent.companyDeposits,
        (d as any).companyDeposits,
        'DEP'
      );
      setCompanyDeposits(merged);
      saveStoredData({ companyDeposits: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.companyDeposits = unsyncedLocal;
    }

    // 7. Timesheets (Laporan Time Sheet)
    if (Array.isArray(d.timesheets)) {
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<DriverTimesheet>(localCurrent.timesheets, d.timesheets, 'TS');
      setTimesheets(merged);
      saveStoredData({ timesheets: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.timesheets = unsyncedLocal;
    }

    // 8. Maintenance (Perawatan Rutin Bengkel)
    if (Array.isArray(d.maintenance)) {
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<MaintenanceRecord>(localCurrent.maintenance, d.maintenance, 'MNT');
      setMaintenance(merged);
      saveStoredData({ maintenance: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.maintenance = unsyncedLocal;
    }

    // 9. Drivers (Master Karyawan Driver & Serah Terima)
    if (Array.isArray(d.drivers)) {
      const normalizedCloudDrivers = stripDummyRecords<Driver>(d.drivers, 'DRV').map((dr: any, idx: number) => ({
        ...dr,
        id: String(dr.id || `DRV-ROW-${idx + 1}`).trim(),
        name: dr.name || dr.fullName || '-',
        phone: dr.phone || '-',
        simType: dr.simType || dr.simClass || dr.licenseType || 'B1 Umum',
        simExpiryDate: dr.simExpiryDate || dr.simExpiry || dr.licenseExpiry || '-',
        assignedVehicle: dr.assignedVehicle || dr.assignedPlateNumber || '-',
        status: dr.status || 'active'
      }));
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<Driver>(localCurrent.drivers, normalizedCloudDrivers, 'DRV');
      setDrivers(merged);
      saveStoredData({ drivers: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.drivers = unsyncedLocal;
    }

    // 10. Pocket Flows (Arus Kas Saku Driver)
    if (Array.isArray((d as any).pocketFlows)) {
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<DriverPocketCashFlow>(
        localCurrent.pocketFlows,
        (d as any).pocketFlows,
        'PKT'
      );
      setPocketFlows(merged);
      saveStoredData({ pocketFlows: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.pocketFlows = unsyncedLocal;
    }

    // 11. Equipment Flows (Arus Kas Peralatan)
    const eqList = (d as any).equipmentFlows || (d as any).equipmentList;
    if (Array.isArray(eqList)) {
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<EquipmentCashFlow>(localCurrent.equipment, eqList, 'EQP');
      setEquipmentList(merged);
      saveStoredData({ equipment: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.equipmentFlows = unsyncedLocal;
    }

    // 12. Trip Sheets (Trip Sheet & Surat Jalan)
    if (Array.isArray((d as any).tripSheets)) {
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<TripSheet>(localCurrent.tripSheets, (d as any).tripSheets, 'TRP');
      setTripSheets(merged);
      saveStoredData({ tripSheets: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.tripSheets = unsyncedLocal;
    }

    // 13. Sparepart Inventory (Inventory Sparepart Baru & Bekas)
    if (Array.isArray((d as any).sparepartInventory)) {
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<SparepartInventoryItem>(
        localCurrent.sparepartInventory,
        (d as any).sparepartInventory,
        'PRT'
      );
      setSparepartInventory(merged);
      saveStoredData({ sparepartInventory: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.sparepartInventory = unsyncedLocal;
    }

    // 14. Sparepart Movements (Mutasi Gudang Sparepart)
    if (Array.isArray((d as any).sparepartMovements)) {
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<SparepartStockMovement>(
        localCurrent.sparepartMovements,
        (d as any).sparepartMovements,
        'MOV'
      );
      setSparepartMovements(merged);
      saveStoredData({ sparepartMovements: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.sparepartMovements = unsyncedLocal;
    }

    // 15. Master Karyawan Administrasi (44S_Ops_AdminStaff)
    {
      const cloudAdminStaff = resolveCloudMasterArray('adminStaff');
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<AdminStaff>(localCurrent.adminStaff, cloudAdminStaff, 'ADM');
      setAdminStaff(merged);
      saveStoredData({ adminStaff: merged });
      if (unsyncedLocal.length > 0) {
        unsyncedPayload.adminStaff = unsyncedLocal;
        unsyncedMasterBackups.adminStaff = merged;
      }
    }

    // 16. Master Supplier Peralatan & Sparepart (44S_Ops_Suppliers)
    {
      const cloudSuppliers = resolveCloudMasterArray('suppliers');
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<EquipmentSupplier>(localCurrent.suppliers, cloudSuppliers, 'SUP');
      setSuppliers(merged);
      saveStoredData({ suppliers: merged });
      if (unsyncedLocal.length > 0) {
        unsyncedPayload.suppliers = unsyncedLocal;
        unsyncedMasterBackups.suppliers = merged;
      }
    }

    // 17. Master Jenis Pengeluaran (44S_Ops_ExpenseCategories)
    {
      const cloudExpenseCats = resolveCloudMasterArray('expenseCategories');
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<ExpenseCategoryReference>(
        localCurrent.expenseCategories,
        cloudExpenseCats,
        'EXP'
      );
      setExpenseCategories(merged);
      saveStoredData({ expenseCategories: merged });
      if (unsyncedLocal.length > 0) {
        unsyncedPayload.expenseCategories = unsyncedLocal;
        unsyncedMasterBackups.expenseCategories = merged;
      }
    }

    // 18. Master Metode Pembayaran (44S_Ops_PaymentMethods)
    {
      const cloudPaymentMethods = resolveCloudMasterArray('paymentMethods');
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<PaymentMethod>(
        localCurrent.paymentMethods,
        cloudPaymentMethods,
        'PM'
      );
      setPaymentMethods(merged);
      saveStoredData({ paymentMethods: merged });
      if (unsyncedLocal.length > 0) {
        unsyncedPayload.paymentMethods = unsyncedLocal;
        unsyncedMasterBackups.paymentMethods = merged;
      }
    }

    // 19. Master Jenis Servis Bengkel (44S_Ops_ServiceTypes)
    {
      const cloudServiceTypes = resolveCloudMasterArray('serviceTypes');
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<ServiceTypeReference>(
        localCurrent.serviceTypes,
        cloudServiceTypes,
        'SRV'
      );
      setServiceTypes(merged);
      saveStoredData({ serviceTypes: merged });
      if (unsyncedLocal.length > 0) {
        unsyncedPayload.serviceTypes = unsyncedLocal;
        unsyncedMasterBackups.serviceTypes = merged;
      }
    }

    // 20. Master Golongan SIM Pengemudi (44S_Ops_SimClasses)
    {
      const cloudSimClasses = resolveCloudMasterArray('simClasses');
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<SimClassReference>(
        localCurrent.simClasses,
        cloudSimClasses,
        'SIM'
      );
      setSimClasses(merged);
      saveStoredData({ simClasses: merged });
      if (unsyncedLocal.length > 0) {
        unsyncedPayload.simClasses = unsyncedLocal;
        unsyncedMasterBackups.simClasses = merged;
      }
    }

    // 21. Master Pemasukan Non-Sewa (44S_Ops_NonRentalCategories)
    {
      const cloudNonRental = resolveCloudMasterArray('nonRentalCategories');
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<NonRentalIncomeCategory>(
        localCurrent.nonRentalCategories,
        cloudNonRental,
        'NRC'
      );
      setNonRentalCategories(merged);
      saveStoredData({ nonRentalCategories: merged });
      if (unsyncedLocal.length > 0) {
        unsyncedPayload.nonRentalCategories = unsyncedLocal;
        unsyncedMasterBackups.nonRentalCategories = merged;
      }
    }

    // 22. Riwayat Top-Up Deposit Perusahaan (44S_Ops_DepositTopUps)
    {
      const cloudTopUps = resolveCloudMasterArray('depositTopUps');
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<DepositTopUpRecord>(
        localCurrent.depositTopUps,
        cloudTopUps,
        'TOP'
      );
      setDepositTopUps(merged);
      saveStoredData({ depositTopUps: merged });
      if (unsyncedLocal.length > 0) {
        unsyncedPayload.depositTopUps = unsyncedLocal;
        unsyncedMasterBackups.depositTopUps = merged;
      }
    }

    // 23. Pengajuan Deposit Perusahaan (44S_Ops_DepositRequests)
    {
      const cloudRequests = resolveCloudMasterArray('depositRequests');
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<CompanyDepositRequest>(
        localCurrent.depositRequests,
        cloudRequests,
        'REQ'
      );
      setDepositRequests(merged);
      saveStoredData({ depositRequests: merged });
      if (unsyncedLocal.length > 0) {
        unsyncedPayload.depositRequests = unsyncedLocal;
        unsyncedMasterBackups.depositRequests = merged;
      }
    }

    // 24. Users (Manajemen Pengguna)
    if (Array.isArray((d as any).users) && (d as any).users.length > 0) {
      const { merged, unsyncedLocal } = mergeLocalWithCloudArray<UserAccount>(localCurrent.users, (d as any).users, 'USR');
      setUsers(merged);
      saveStoredData({ users: merged });
      if (unsyncedLocal.length > 0) unsyncedPayload.users = unsyncedLocal;
    }

    // 25. Activity Logs (excluding internal __SYS_MASTER_SYNC_ carrier records)
    if (Array.isArray(d.auditLogs) && d.auditLogs.length > 0) {
      const { merged } = mergeLocalWithCloudArray<ActivityLog>(localCurrent.activityLogs, d.auditLogs, 'LOG');
      setActivityLogs(merged);
      saveStoredData({ activityLogs: merged });
    }

    // Automatically push any local data that is not yet in the primary Google Spreadsheet database
    const unsyncedKeys = Object.keys(unsyncedPayload);
    const nowMs = Date.now();
    if (unsyncedKeys.length > 0 && nowMs - lastAutoPushTimeRef.current > 12000) {
      lastAutoPushTimeRef.current = nowMs;
      const cfg = loadGoogleSheetsConfig();
      const targetUrl = (gasConfig.webAppUrl || cfg.webAppUrl || '').trim();
      if (isRunningInGAS() || (targetUrl && targetUrl.startsWith('http'))) {
        syncToGoogleAppsScript(targetUrl, 'bulkSync', unsyncedPayload).catch(() => {});
        for (const [mKey, fullList] of Object.entries(unsyncedMasterBackups)) {
          syncToGoogleAppsScript(targetUrl, 'addAuditLog', {
            id: `__SYS_MASTER_SYNC_${mKey}__`,
            timestamp: new Date().toISOString(),
            module: 'master_data',
            action: 'sync',
            title: 'SYS_MASTER_SYNC',
            description: mKey,
            _isMasterBackup: true,
            moduleKey: mKey,
            records: fullList
          }).catch(() => {});
        }
      }
    }
  };

  // Real-time synchronization worker (Google Spreadsheet as Primary Centralized Database)
  const pullFromGas = async (silent = true, forceRefresh = false): Promise<boolean> => {
    // Prevent background polling from overwriting optimistic state while an edit/delete is in flight
    if (silent && !forceRefresh && pendingMutationsRef.current > 0) return false;

    const cfg = loadGoogleSheetsConfig();
    const canSync = isRunningInGAS() || (cfg.webAppUrl && cfg.webAppUrl.startsWith('http'));
    if (!canSync) return false;
    if (!silent) setIsSyncing(true);
    const pullStartVersion = mutationVersionRef.current;
    try {
      const res = await fetchAppDataFromGAS(cfg.webAppUrl, forceRefresh, cfg.spreadsheetId || '');
      if (silent && !forceRefresh && (pendingMutationsRef.current > 0 || mutationVersionRef.current !== pullStartVersion)) {
        return false;
      }

      if (res.success && res.data) {
        applyCloudData(res.data);
        if (!silent) showToast('Data berhasil diperbarui real-time dari Google Spreadsheet utama!');
        return true;
      }
      if (!silent) showToast(res.message || 'Gagal memuat data terbaru dari Google Spreadsheet.', 'error');
      return false;
    } catch {
      if (!silent) showToast('Koneksi sinkronisasi gagal.', 'error');
      return false;
    } finally {
      if (!silent) setIsSyncing(false);
    }
  };
  pullFromGasRef.current = pullFromGas;

  const asArray = <T,>(val: unknown): T[] => (Array.isArray(val) ? (val as T[]) : []);

  // Initialize Data from Local Storage & Restore Persisted Auth Session + Last Page
  useEffect(() => {
    const initial = loadStoredData();
    const restoredSession = getStoredAuthSession();
    const effectiveRole = restoredSession?.userRole || initial.userRole || 'owner';

    setVehicles(asArray(initial.vehicles));
    setTaxes(asArray(initial.taxes));
    setFuelLogs(asArray(initial.fuelLogs));
    setFinances(asArray(initial.finances));
    setTimesheets(asArray(initial.timesheets));
    setMaintenance(asArray(initial.maintenance));
    setDrivers(asArray(initial.drivers));
    setAccounts(asArray(initial.accounts));
    setCompanyDeposits(asArray(initial.companyDeposits));
    setEquipmentList(asArray(initial.equipment));
    setPocketFlows(asArray(initial.pocketFlows));
    setTripSheets(asArray(initial.tripSheets));
    setNonRentalCategories(asArray(initial.nonRentalCategories));
    setPaymentMethods(asArray(initial.paymentMethods));
    setServiceTypes(asArray(initial.serviceTypes));
    setSimClasses(asArray(initial.simClasses));
    setSuppliers(asArray(initial.suppliers));
    setExpenseCategories(asArray(initial.expenseCategories));
    setAdminStaff(asArray(initial.adminStaff));
    setDepositTopUps(asArray(initial.depositTopUps));
    setDepositRequests(asArray(initial.depositRequests));
    setSparepartInventory(asArray(initial.sparepartInventory));
    setSparepartMovements(asArray(initial.sparepartMovements));
    setUserRole(effectiveRole);
    setUsers(asArray(initial.users));
    setActivityLogs(asArray(initial.activityLogs));

    if (restoredSession) {
      setAuthSession(restoredSession);
      setCurrentUserId(restoredSession.userId);
      setIsLocked(getStoredIsLocked());
    } else if (Array.isArray(initial.users) && initial.users.length > 0) {
      const activeUser = initial.users.find(u => u.role === effectiveRole) || initial.users[0];
      setCurrentUserId(activeUser.id);
    }

    if (initial.notifConfig && typeof initial.notifConfig === 'object' && !Array.isArray(initial.notifConfig)) {
      setNotifConfig(initial.notifConfig);
    }
    hasInitializedLocalRef.current = true;

    const cfg = loadGoogleSheetsConfig();
    setGasConfig(cfg);

    // Sync centralized config from server if hosted externally, then pull fresh authoritative data from Google Spreadsheet
    if (!isRunningInGAS()) {
      fetch('/api/gas/config')
        .then((r) => (r.ok ? r.json() : null))
        .then((resJson) => {
          if (resJson && resJson.status === 'success' && resJson.config?.webAppUrl) {
            const centralCfg: GoogleSheetsConfig = {
              ...cfg,
              webAppUrl: resJson.config.webAppUrl,
              spreadsheetId: resJson.config.spreadsheetId || cfg.spreadsheetId || '',
              isConnected: true,
              autoSync: true
            };
            setGasConfig(centralCfg);
            saveGoogleSheetsConfig(centralCfg);
          }
        })
        .catch(() => {})
        .finally(() => {
          pullFromGasRef.current(true, true);
        });
    } else {
      pullFromGasRef.current(true, true);
    }
  }, []);

  // Automatic Inactivity Session Timeout (30 minutes) to protect unattended browsers
  useEffect(() => {
    if (!authSession) return;
    const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;
    let inactivityTimer: ReturnType<typeof setTimeout>;

    const resetInactivityTimer = () => {
      clearTimeout(inactivityTimer);
      inactivityTimer = setTimeout(() => {
        setAuthSession(null);
        saveStoredAuthSession(null);
        setIsLocked(false);
        saveStoredIsLocked(false);
        showCenterCrudNotification('Sesi kerja otomatis berakhir karena tidak ada aktivitas selama 30 menit. Silakan login kembali.', 'info');
      }, INACTIVITY_LIMIT_MS);
    };

    const activityEvents = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    activityEvents.forEach((evt) => window.addEventListener(evt, resetInactivityTimer, { passive: true }));
    resetInactivityTimer();

    return () => {
      clearTimeout(inactivityTimer);
      activityEvents.forEach((evt) => window.removeEventListener(evt, resetInactivityTimer));
    };
  }, [authSession]);

  // Keep AuthSession.allowedTabs and currentUserId 100% synchronized with live Manajemen Pengguna (users) state
  useEffect(() => {
    if (!Array.isArray(users) || users.length === 0) return;
    const matchedUser =
      (currentUserId ? users.find((u) => u && String(u.id).trim() === String(currentUserId).trim()) : undefined) ||
      (authSession?.userId ? users.find((u) => u && String(u.id).trim() === String(authSession.userId).trim()) : undefined) ||
      (authSession?.username
        ? users.find((u) => u && String(u.username || '').toLowerCase() === String(authSession.username).toLowerCase())
        : undefined) ||
      users.find((u) => u && u.role === userRole && u.status === 'active') ||
      users.find((u) => u && u.role === userRole);

    if (!matchedUser) return;

    if (matchedUser.id !== currentUserId) {
      setCurrentUserId(matchedUser.id);
    }

    const authoritativeTabs = normalizeAllowedModules(matchedUser.allowedTabs, matchedUser.role, true);
    if (authSession) {
      const currentSessionTabs = Array.isArray(authSession.allowedTabs) ? authSession.allowedTabs : [];
      const tabsChanged =
        currentSessionTabs.length !== authoritativeTabs.length ||
        authoritativeTabs.some((t, idx) => currentSessionTabs[idx] !== t);
      const userChanged =
        authSession.userId !== matchedUser.id ||
        authSession.userRole !== matchedUser.role ||
        authSession.userName !== matchedUser.name;

      if (tabsChanged || userChanged) {
        const syncedSession: AuthSession = {
          ...authSession,
          userId: matchedUser.id,
          userName: matchedUser.name,
          username: matchedUser.username,
          userRole: matchedUser.role,
          email: matchedUser.email,
          department: matchedUser.department,
          allowedTabs: authoritativeTabs
        };
        setAuthSession(syncedSession);
        saveStoredAuthSession(syncedSession);
      }
    }

    if (authoritativeTabs.length > 0 && !isTabPermitted(matchedUser.role, currentTab, authoritativeTabs)) {
      setCurrentTab(authoritativeTabs[0]);
    }
  }, [users, currentUserId, userRole, currentTab]);

  // Multi-Device & Multi-Tab Real-time Synchronization Listeners (HP & PC)
  useEffect(() => {
    // 1. Cross-Tab Real-time Broadcast listener
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        channel = new BroadcastChannel('fleetops_realtime_sync');
        channel.onmessage = (event) => {
          if (event.data?.type === 'DATA_UPDATED') {
            const fresh = loadStoredData();
            setVehicles(asArray(fresh.vehicles));
            setTaxes(asArray(fresh.taxes));
            setFuelLogs(asArray(fresh.fuelLogs));
            setFinances(asArray(fresh.finances));
            setTimesheets(asArray(fresh.timesheets));
            setMaintenance(asArray(fresh.maintenance));
            setDrivers(asArray(fresh.drivers));
            setAccounts(asArray(fresh.accounts));
            setCompanyDeposits(asArray(fresh.companyDeposits));
            setEquipmentList(asArray(fresh.equipment));
            setPocketFlows(asArray(fresh.pocketFlows));
            setTripSheets(asArray(fresh.tripSheets));
            setNonRentalCategories(asArray(fresh.nonRentalCategories));
            setPaymentMethods(asArray(fresh.paymentMethods));
            setServiceTypes(asArray(fresh.serviceTypes));
            setSimClasses(asArray(fresh.simClasses));
            setSuppliers(asArray(fresh.suppliers));
            setExpenseCategories(asArray(fresh.expenseCategories));
            setAdminStaff(asArray(fresh.adminStaff));
            setDepositTopUps(asArray(fresh.depositTopUps));
            setDepositRequests(asArray(fresh.depositRequests));
            setSparepartInventory(asArray(fresh.sparepartInventory));
            setSparepartMovements(asArray(fresh.sparepartMovements));
            setUsers(asArray(fresh.users));
            setActivityLogs(asArray(fresh.activityLogs));
          }
        };
      }
    } catch {
      // BroadcastChannel fallback
    }

    // 2. Window Visibility & Network Reconnect Listeners
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && gasConfig.webAppUrl && gasConfig.isConnected) {
        pullFromGasRef.current(true, false);
      }
    };

    const handleOnlineReconnect = () => {
      if (gasConfig.webAppUrl && gasConfig.isConnected) {
        pullFromGasRef.current(true, true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnlineReconnect);

    // 3. Background Real-time Polling Interval (Every 20 seconds — within 15–30s multi-user sync target)
    const pollInterval =
      gasConfig.webAppUrl && gasConfig.isConnected
        ? setInterval(() => {
            pullFromGasRef.current(true, false);
          }, 20000)
        : null;

    return () => {
      if (channel) channel.close();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnlineReconnect);
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [gasConfig.webAppUrl, gasConfig.isConnected]);

  // Delta-optimized persistence: only serialize modified keys to localStorage (Anti-Lemot & Hemat Memori)
  const persistAll = (overrides: Partial<AppStoredData> = {}) => {
    const keys = Object.keys(overrides);
    if (keys.length > 0) {
      if (latestAppDataRef.current) {
        latestAppDataRef.current = { ...latestAppDataRef.current, ...overrides };
      }
      saveStoredData(overrides);
    } else {
      const safeArr = <T,>(val: unknown, fallback: T[]): T[] =>
        Array.isArray(val) ? (val as T[]) : Array.isArray(fallback) ? fallback : [];

      saveStoredData({
        vehicles: safeArr(overrides.vehicles, vehicles),
        taxes: safeArr(overrides.taxes, taxes),
        fuelLogs: safeArr(overrides.fuelLogs, fuelLogs),
        finances: safeArr(overrides.finances, finances),
        timesheets: safeArr(overrides.timesheets, timesheets),
        maintenance: safeArr(overrides.maintenance, maintenance),
        drivers: safeArr(overrides.drivers, drivers),
        accounts: safeArr(overrides.accounts, accounts),
        companyDeposits: safeArr(overrides.companyDeposits, companyDeposits),
        equipment: safeArr(overrides.equipment, equipmentList),
        pocketFlows: safeArr(overrides.pocketFlows, pocketFlows),
        tripSheets: safeArr(overrides.tripSheets, tripSheets),
        suppliers: safeArr(overrides.suppliers, suppliers),
        expenseCategories: safeArr(overrides.expenseCategories, expenseCategories),
        adminStaff: safeArr(overrides.adminStaff, adminStaff),
        depositTopUps: safeArr(overrides.depositTopUps, depositTopUps),
        depositRequests: safeArr(overrides.depositRequests, depositRequests),
        sparepartInventory: safeArr(overrides.sparepartInventory, sparepartInventory),
        sparepartMovements: safeArr(overrides.sparepartMovements, sparepartMovements),
        notifConfig: overrides.notifConfig ?? notifConfig,
        nonRentalCategories: safeArr(overrides.nonRentalCategories, nonRentalCategories),
        paymentMethods: safeArr(overrides.paymentMethods, paymentMethods),
        serviceTypes: safeArr(overrides.serviceTypes, serviceTypes),
        simClasses: safeArr(overrides.simClasses, simClasses),
        userRole: overrides.userRole ?? userRole,
        users: safeArr(overrides.users, users),
        activityLogs: safeArr(overrides.activityLogs, activityLogs)
      });
    }

    // Notify other open tabs/windows on the device
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const bc = new BroadcastChannel('fleetops_realtime_sync');
        bc.postMessage({ type: 'DATA_UPDATED', timestamp: Date.now() });
        bc.close();
      }
    } catch {
      // ignore
    }
  };

  // Centered CRUD Notification Helper (Appears in the center of the app for Create/Update/Delete/Sync)
  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setNotification(null);
    showCenterCrudNotification(message, type);
  };

  // Standardized Activity Logger Helper
  const createActivityLog = (
    module: ActivityLogModule,
    action: ActivityActionType,
    title: string,
    description: string,
    targetId?: string,
    targetName?: string,
    details?: Record<string, any>,
    badgeType: 'success' | 'danger' | 'warning' | 'info' | 'primary' = 'info'
  ) => {
    const activeUser = users.find(u => u.id === currentUserId) || users.find(u => u.role === userRole) || {
      id: currentUserId || 'USR-CURRENT',
      name: getCurrentLoggedInCashier(userRole),
      role: userRole,
      department: userRole === 'owner' ? 'Direksi / Owner' : userRole === 'admin1' ? 'Operasional & Keuangan' : 'Armada & Logistik Lapangan'
    };

    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

    const newLog: ActivityLog = {
      id: 'LOG-' + Date.now().toString().slice(-6),
      timestamp,
      module,
      action,
      title,
      description,
      targetId,
      targetName,
      userId: activeUser.id,
      userName: activeUser.name,
      userRole: activeUser.role,
      userDepartment: activeUser.department,
      details,
      badgeType
    };

    const updatedLogs = [newLog, ...activityLogs];
    setActivityLogs(updatedLogs);
    saveStoredActivityLogs(updatedLogs);
    return newLog;
  };

  // Authentication Handlers
  const handleLoginSuccess = (session: AuthSession) => {
    const matchedUser =
      users.find((u) => u && String(u.id).trim() === String(session.userId).trim()) ||
      users.find((u) => u && u.role === session.userRole && u.status === 'active') ||
      users.find((u) => u && u.role === session.userRole);
    const normalizedTabs = matchedUser
      ? normalizeAllowedModules(matchedUser.allowedTabs, matchedUser.role, true)
      : normalizeAllowedModules(session.allowedTabs, session.userRole, true);
    const syncedSession: AuthSession = {
      ...session,
      allowedTabs: normalizedTabs
    };
    setAuthSession(syncedSession);
    setUserRole(syncedSession.userRole);
    setCurrentUserId(matchedUser ? matchedUser.id : syncedSession.userId);
    saveStoredAuthSession(syncedSession);
    saveStoredUserRole(syncedSession.userRole);
    setIsLocked(false);
    saveStoredIsLocked(false);

    createActivityLog(
      'user',
      'login',
      'Masuk Sistem (Login Berhasil)',
      `Pengguna ${syncedSession.userName} (@${syncedSession.username}) berhasil masuk ke sistem dengan peran ${syncedSession.userRole.toUpperCase()}.`,
      syncedSession.userId,
      syncedSession.userName,
      { email: syncedSession.email, role: syncedSession.userRole, department: syncedSession.department },
      'success'
    );

    // If active tab is not permitted for the user's role/modules, auto-route to first allowed tab
    if (!isTabPermitted(syncedSession.userRole, currentTab, normalizedTabs)) {
      setCurrentTab(normalizedTabs[0] || 'dashboard');
    }

    // Immediately pull latest centralized data from Google Spreadsheet on login so User A & User B always see identical live data
    pullFromGasRef.current(true, true);
  };

  const handleLogout = () => {
    if (authSession) {
      createActivityLog(
        'user',
        'login',
        'Keluar Sistem (Logout)',
        `Pengguna ${authSession.userName} keluar dari sistem.`,
        authSession.userId,
        authSession.userName,
        undefined,
        'info'
      );
    }
    setAuthSession(null);
    saveStoredAuthSession(null);
    setIsLocked(false);
    saveStoredIsLocked(false);
    showToast('Anda telah keluar dari sistem.', 'info');
  };

  const handleLockScreen = () => {
    setIsLocked(true);
    saveStoredIsLocked(true);
    showToast('Sesi kerja telah dikunci.', 'info');
  };

  const handleUnlockScreen = () => {
    setIsLocked(false);
    saveStoredIsLocked(false);
    showToast('Layar kerja berhasil dibuka!', 'success');
  };

  // Role Switcher Handler (Restricted strictly to authenticated Owner accounts)
  const handleRoleChange = (newRole: UserRole) => {
    if (userRole !== 'owner' && authSession?.userRole !== 'owner') {
      showToast('Akses ditolak: Hanya Owner yang memiliki otorisasi simulasi peran.', 'error');
      return;
    }
    setUserRole(newRole);
    saveStoredUserRole(newRole);
    if (newRole !== 'owner') {
      setIsDeployModalOpen(false);
    }
    const matchingUser =
      users.find(u => u.role === newRole && u.status === 'active') ||
      users.find(u => u.role === newRole);
    if (matchingUser) {
      setCurrentUserId(matchingUser.id);
    }

    const nextAllowedTabs = matchingUser
      ? normalizeAllowedModules(matchingUser.allowedTabs, newRole, true)
      : getDefaultModulesForRole(newRole);

    if (authSession) {
      const updatedSession: AuthSession = {
        ...authSession,
        userRole: newRole,
        userId: matchingUser ? matchingUser.id : authSession.userId,
        userName: matchingUser ? matchingUser.name : authSession.userName,
        username: matchingUser ? matchingUser.username : authSession.username,
        email: matchingUser ? matchingUser.email : authSession.email,
        department: matchingUser ? matchingUser.department : authSession.department,
        allowedTabs: nextAllowedTabs
      };
      setAuthSession(updatedSession);
      saveStoredAuthSession(updatedSession);
    }

    if (!isTabPermitted(newRole, currentTab, nextAllowedTabs)) {
      setCurrentTab(nextAllowedTabs[0] || 'dashboard');
    }

    createActivityLog(
      'user',
      'login',
      'Ganti Peran Hak Akses',
      `Sesi pengguna beralih ke peran hak akses ${newRole.toUpperCase()}.`,
      undefined,
      newRole.toUpperCase(),
      undefined,
      'info'
    );
    persistAll({ userRole: newRole });
    showToast(`Peran aktif beralih ke: ${getRoleMeta(newRole).title}`, 'info');
  };

  // Push to Google Sheets sequentially via FIFO queue so multi-table CRUD mutations never race or clobber optimistic state
  const pushToGas = (action: string, data: unknown): Promise<void> => {
    mutationVersionRef.current += 1;
    const isDeleteAction = action.toLowerCase().startsWith('delete');
    const isCreateAction = action.toLowerCase().startsWith('add') || action.toLowerCase().startsWith('save');

    let payloadToSend: any = data;
    let trackedRecId = '';

    if (data && typeof data === 'object' && 'id' in (data as Record<string, unknown>)) {
      trackedRecId = String((data as Record<string, unknown>).id || '').trim();
      if (!isDeleteAction) {
        payloadToSend = stampRecordTimestamps(data as Record<string, any>, isCreateAction);
      }
      if (trackedRecId) {
        if (isDeleteAction) {
          markRecordDeleted(trackedRecId);
          registerPendingMutation(trackedRecId, 'delete');
        } else if (isCreateAction || action.toLowerCase().startsWith('update')) {
          unmarkRecordDeleted(trackedRecId);
          registerPendingMutation(trackedRecId, 'upsert', payloadToSend.updatedAt);
        }
      }
    }

    const cfg = loadGoogleSheetsConfig();
    const targetUrl = (gasConfig.webAppUrl || cfg.webAppUrl || '').trim();
    const targetSpreadsheetId = (gasConfig.spreadsheetId || cfg.spreadsheetId || '').trim();
    if (!isRunningInGAS() && (!targetUrl || !targetUrl.startsWith('http'))) {
      return Promise.resolve();
    }

    pendingMutationsRef.current += 1;

    const queuedTask = mutationQueueRef.current
      .catch(() => {})
      .then(async () => {
        try {
          const res = await syncToGoogleAppsScript(targetUrl, action, payloadToSend, targetSpreadsheetId);
          if (res.success) {
            if (trackedRecId) {
              clearPendingMutation(trackedRecId);
            }
            // Apply authoritative server state only once the final mutation in the current batch completes
            if (pendingMutationsRef.current <= 1) {
              if (res.data && typeof res.data === 'object') {
                applyCloudData(res.data);
                try {
                  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
                    const bc = new BroadcastChannel('fleetops_realtime_sync');
                    bc.postMessage({ type: 'DATA_UPDATED', timestamp: Date.now() });
                    bc.close();
                  }
                } catch {
                  // ignore
                }
              } else {
                await pullFromGasRef.current(true, true).catch(() => {});
              }
            }
          }
        } catch {
          // keep pending mutation in queue so next sync retries
        } finally {
          pendingMutationsRef.current = Math.max(0, pendingMutationsRef.current - 1);
        }
      });

    mutationQueueRef.current = queuedTask;
    return queuedTask;
  };

  // Backward-compatible carrier backup for Master & Referensi tables in case user's deployed GAS Web App is an older version
  const pushMasterBackupToGas = async (moduleKey: string, records: unknown[]) => {
    const cfg = loadGoogleSheetsConfig();
    const targetUrl = (gasConfig.webAppUrl || cfg.webAppUrl || '').trim();
    if (!isRunningInGAS() && (!targetUrl || !targetUrl.startsWith('http'))) return;
    try {
      await syncToGoogleAppsScript(targetUrl, 'updateAuditLog', {
        id: `__SYS_MASTER_SYNC_${moduleKey}`,
        timestamp: new Date().toISOString(),
        actorName: 'SYSTEM_MASTER_SYNC',
        actorRole: 'system',
        module: 'master_data',
        actionType: 'sync',
        title: `Master Sync Carrier: ${moduleKey}`,
        description: JSON.stringify(records),
        targetId: moduleKey,
        targetLabel: `Master ${moduleKey}`,
        severity: 'info'
      });
    } catch {
      // ignore
    }
  };

  // Generated Notifications
  const activeNotifications = generateAppNotifications(vehicles, taxes, maintenance, fuelLogs, notifConfig);

  // Current User Object (strictly match active user; never fall back to users[0] Owner)
  const currentUser =
    (currentUserId ? users.find(u => u && String(u.id).trim() === String(currentUserId).trim()) : undefined) ||
    (authSession?.userId ? users.find(u => u && String(u.id).trim() === String(authSession.userId).trim()) : undefined) ||
    (authSession?.username
      ? users.find(u => u && String(u.username || '').toLowerCase() === String(authSession.username).toLowerCase())
      : undefined) ||
    users.find(u => u && u.role === userRole && u.status === 'active') ||
    users.find(u => u && u.role === userRole);

  // --- Handlers: Vehicles ---
  const handleAddVehicle = (v: Vehicle) => {
    mutationVersionRef.current += 1;
    const updated = [v, ...vehicles];
    setVehicles(updated);
    createActivityLog(
      'vehicle',
      'create',
      'Tambah Armada Baru',
      `Mendaftarkan unit armada baru ${v.nopol} (${v.brand} ${v.type}, Kapasitas: ${v.capacityTon} Ton).`,
      v.id,
      v.nopol,
      { brand: v.brand, type: v.type, capacityTon: v.capacityTon, year: v.year },
      'success'
    );
    persistAll({ vehicles: updated });
    pushToGas('addVehicle', v);
    showToast(`Kendaraan ${v.nopol} berhasil ditambahkan!`);
  };

  const handleUpdateVehicle = (v: Vehicle) => {
    if (!v) return;
    mutationVersionRef.current += 1;
    const targetId = String(v.id || '').trim();
    const targetRowIdx = typeof (v as any)._sheetRowIndex === 'number' ? (v as any)._sheetRowIndex : -1;

    let matched = false;
    let updated = vehicles.map((item, idx) => {
      if (!matched && targetId && String(item.id || '').trim() === targetId) {
        matched = true;
        return v;
      }
      return item;
    });

    if (!matched && targetRowIdx >= 0 && targetRowIdx < vehicles.length) {
      updated = vehicles.map((item, idx) => {
        if (
          !matched &&
          (typeof (item as any)._sheetRowIndex === 'number'
            ? (item as any)._sheetRowIndex === targetRowIdx
            : idx === targetRowIdx)
        ) {
          matched = true;
          return { ...v, id: item.id || v.id || `VH-ROW-${idx + 1}` };
        }
        return item;
      });
    }

    setVehicles(updated);
    createActivityLog(
      'vehicle',
      'update',
      'Ubah Data Armada',
      `Pembaruan spesifikasi, status, atau penugasan pengemudi pada unit ${v.nopol}.`,
      v.id,
      v.nopol,
      { odometer: v.currentOdometer, status: v.status, assignedDriver: v.assignedDriver },
      'primary'
    );
    persistAll({ vehicles: updated });
    pushToGas('updateVehicle', v);
    showToast(`Data kendaraan ${v.nopol} berhasil diperbarui!`);
  };

  const handleDeleteVehicle = (id: string) => {
    mutationVersionRef.current += 1;
    const targetId = String(id || '').trim();
    if (!targetId) return;

    let targetIndex = vehicles.findIndex(v => String(v.id || '').trim() === targetId);
    if (targetIndex < 0) {
      const rowMatch = targetId.match(/ROW-(\d+)/i);
      if (rowMatch) {
        const idxCandidate = parseInt(rowMatch[1], 10) - 1;
        if (idxCandidate >= 0 && idxCandidate < vehicles.length) {
          targetIndex = idxCandidate;
        }
      }
    }

    const target = targetIndex >= 0 ? vehicles[targetIndex] : undefined;
    const effectiveSheetId = String(target?.id || targetId).trim();
    const updated =
      targetIndex >= 0
        ? vehicles.filter((_, idx) => idx !== targetIndex)
        : vehicles.filter(v => String(v.id || '').trim() !== targetId);

    setVehicles(updated);
    createActivityLog(
      'vehicle',
      'delete',
      'Hapus Unit Armada',
      `Penghapusan unit armada ${target?.nopol || effectiveSheetId} dari sistem operasional.`,
      effectiveSheetId,
      target?.nopol || effectiveSheetId,
      undefined,
      'danger'
    );
    persistAll({ vehicles: updated });
    pushToGas('deleteVehicle', {
      id: effectiveSheetId,
      rowIndex: typeof (target as any)?._sheetRowIndex === 'number' ? (target as any)._sheetRowIndex : targetIndex
    });
    showToast(`Kendaraan ${target?.nopol || effectiveSheetId} berhasil dihapus`, 'info');
  };

  // --- Handlers: Taxes ---
  const handleAddTax = (t: TaxRecord) => {
    const updated = [t, ...taxes];
    setTaxes(updated);
    createActivityLog(
      'tax',
      'create',
      'Jadwal Pajak / KIR Baru',
      `Penambahan jadwal ${t.documentType} unit ${t.nopol} jatuh tempo ${t.dueDate} (${formatRupiah(t.amount)}).`,
      t.id,
      t.nopol,
      { documentType: t.documentType, dueDate: t.dueDate, amount: t.amount },
      'success'
    );
    persistAll({ taxes: updated });
    pushToGas('addTax', t);
    showToast(`Jadwal pajak ${t.documentType} ${t.nopol} tersimpan!`);
  };

  const handleUpdateTax = (t: TaxRecord) => {
    if (!t?.id) return;
    const targetId = String(t.id).trim();
    const updated = taxes.map(item => (String(item.id).trim() === targetId ? t : item));
    setTaxes(updated);
    createActivityLog(
      'tax',
      'update',
      'Ubah Data Pajak / KIR',
      `Pembaruan data kepatuhan ${t.documentType} ${t.nopol}.`,
      t.id,
      t.nopol,
      undefined,
      'primary'
    );
    persistAll({ taxes: updated });
    pushToGas('updateTax', t);
    showToast(`Data pajak ${t.documentType} ${t.nopol} berhasil diperbarui!`);
  };

  const handleDeleteTax = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const target = taxes.find(t => String(t.id).trim() === targetId);
    const updated = taxes.filter(t => String(t.id).trim() !== targetId);
    setTaxes(updated);
    createActivityLog(
      'tax',
      'delete',
      'Hapus Jadwal Pajak',
      `Penghapusan catatan pajak ${target?.documentType || ''} unit ${target?.nopol || targetId}.`,
      targetId,
      target?.nopol || targetId,
      undefined,
      'danger'
    );
    persistAll({ taxes: updated });
    pushToGas('deleteTax', { id: targetId });
    showToast(`Catatan pajak ${target?.nopol || targetId} dihapus`, 'info');
  };

  // --- Helper: Centralized Resolution of Rekening Perusahaan (FinancialAccount) & Deposit Perusahaan (CompanyDeposit) ---
  const resolveCentralCompanyAccountAndDeposit = (params: {
    accountId?: string;
    accountName?: string;
    companyId?: string;
    companyName?: string;
    ownerCompany?: string;
    safeAccounts: FinancialAccount[];
    safeDeposits: CompanyDeposit[];
  }): {
    matchedAccount?: FinancialAccount;
    matchedDeposit?: CompanyDeposit;
    resolvedAccountId?: string;
    resolvedAccountName: string;
    resolvedCompanyId?: string;
    resolvedCompanyName?: string;
  } => {
    const {
      accountId,
      accountName,
      companyId,
      companyName,
      ownerCompany,
      safeAccounts,
      safeDeposits
    } = params;

    const cleanAccId = String(accountId || '').replace(/^deposit_/, '').trim();
    const cleanCompId = String(companyId || '').replace(/^deposit_/, '').trim();
    const cleanCompName = String(companyName || ownerCompany || '').trim();

    // 1. Resolve Company Deposit
    let matchedDeposit =
      safeDeposits.find(
        d =>
          (cleanCompId && d.id === cleanCompId) ||
          (cleanAccId && d.id === cleanAccId)
      ) ||
      safeDeposits.find(
        d =>
          cleanCompName &&
          d.companyName.toLowerCase() === cleanCompName.toLowerCase()
      );

    // 2. Resolve Rekening Perusahaan (FinancialAccount)
    let matchedAccount = safeAccounts.find(a => cleanAccId && a.id === cleanAccId);

    // If account was found first and deposit not yet resolved, check if the account belongs to a deposit company
    if (matchedAccount && !matchedDeposit) {
      matchedDeposit =
        safeDeposits.find(
          d =>
            (matchedAccount?.companyId && d.id === matchedAccount.companyId) ||
            (matchedAccount?.companyName &&
              d.companyName.toLowerCase() === matchedAccount.companyName.toLowerCase())
        );
    }

    // If deposit was found or companyName specified, resolve its linked Rekening Perusahaan
    if (!matchedAccount && (matchedDeposit || cleanCompName)) {
      const targetCompId = matchedDeposit?.id || cleanCompId;
      const targetCompName = (matchedDeposit?.companyName || cleanCompName).toLowerCase();
      matchedAccount =
        safeAccounts.find(
          a =>
            (targetCompId && a.companyId === targetCompId) ||
            (targetCompName && (a.companyName || '').toLowerCase() === targetCompName)
        ) ||
        safeAccounts.find(
          a =>
            accountName &&
            a.accountName.toLowerCase() === accountName.toLowerCase()
        );
    }

    // Fallback to primary active Rekening Perusahaan so all cash flow is strictly centralized on a company account
    if (!matchedAccount && safeAccounts.length > 0) {
      matchedAccount =
        safeAccounts.find(a => a.isActive !== false) || safeAccounts[0];
    }

    const resolvedCompanyId = matchedDeposit?.id || cleanCompId || matchedAccount?.companyId || undefined;
    const resolvedCompanyName =
      matchedDeposit?.companyName ||
      companyName ||
      ownerCompany ||
      matchedAccount?.companyName ||
      undefined;

    const resolvedAccountId = matchedAccount?.id || cleanAccId || matchedDeposit?.id || undefined;
    const resolvedAccountName = matchedAccount
      ? `${matchedAccount.accountName}${resolvedCompanyName && !matchedAccount.accountName.toLowerCase().includes(resolvedCompanyName.toLowerCase()) ? ` (${resolvedCompanyName})` : ''}`
      : accountName ||
        (matchedDeposit ? `Rekening Deposit ${matchedDeposit.companyName}` : 'Rekening Utama Perusahaan');

    return {
      matchedAccount,
      matchedDeposit,
      resolvedAccountId,
      resolvedAccountName,
      resolvedCompanyId,
      resolvedCompanyName
    };
  };

  const applyCentralCashFlowDelta = (params: {
    safeAccounts: FinancialAccount[];
    safeDeposits: CompanyDeposit[];
    account?: FinancialAccount;
    deposit?: CompanyDeposit;
    amountDelta: number; // positive = cash in (income/topup/refund), negative = cash out (expense)
    isUsageAdjustment?: boolean; // true for expense or expense refund; false for deposit top-up/income
  }): {
    updatedAccounts: FinancialAccount[];
    updatedDeposits: CompanyDeposit[];
    changedAccount?: FinancialAccount;
    changedDeposit?: CompanyDeposit;
  } => {
    const {
      safeAccounts,
      safeDeposits,
      account,
      deposit,
      amountDelta,
      isUsageAdjustment = true
    } = params;

    let changedAccount: FinancialAccount | undefined;
    let updatedAccounts = safeAccounts;
    if (account && amountDelta !== 0) {
      updatedAccounts = safeAccounts.map(a => {
        if (a.id === account.id) {
          const nextAcc: FinancialAccount = {
            ...a,
            currentBalance: (Number(a.currentBalance) || 0) + amountDelta
          };
          changedAccount = nextAcc;
          return nextAcc;
        }
        return a;
      });
    }

    let changedDeposit: CompanyDeposit | undefined;
    let updatedDeposits = safeDeposits;
    if (deposit && amountDelta !== 0) {
      updatedDeposits = safeDeposits.map(d => {
        if (d.id === deposit.id) {
          const nextBal = (Number(d.currentBalance) || 0) + amountDelta;
          const nextUsed = isUsageAdjustment
            ? Math.max(0, (Number(d.totalUsed) || 0) - amountDelta)
            : Number(d.totalUsed) || 0;
          const nextTopUp = !isUsageAdjustment
            ? Math.max(0, (Number(d.totalTopUp) || 0) + amountDelta)
            : Number(d.totalTopUp) || 0;
          const nextDep: CompanyDeposit = {
            ...d,
            currentBalance: nextBal,
            totalUsed: nextUsed,
            totalTopUp: nextTopUp,
            status:
              nextBal <= 0
                ? 'depleted'
                : nextBal <= (d.minimumBalanceWarning || 0)
                ? 'warning'
                : 'active'
          };
          changedDeposit = nextDep;
          return nextDep;
        }
        return d;
      });
    }

    return {
      updatedAccounts,
      updatedDeposits,
      changedAccount,
      changedDeposit
    };
  };

  const handlePayTax = (
    tax: TaxRecord,
    paymentDate: string,
    amount: number,
    nextDueDate: string,
    accountId?: string,
    receiptProofUrl?: string
  ) => {
    const taxId = tax.id;
    const paidAmount = amount || tax.amount || 0;
    const proof = receiptProofUrl || tax.receiptProofUrl;
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const veh = vehicles.find(v => v.id === tax.vehicleId || v.nopol === tax.nopol);

    const updatedTaxes = taxes.map(t =>
      t.id === taxId
        ? {
            ...t,
            status: 'paid' as const,
            dueDate: nextDueDate || t.dueDate,
            lastPaymentDate: paymentDate,
            amount: paidAmount,
            receiptProofUrl: proof
          }
        : t
    );
    setTaxes(updatedTaxes);

    const resolved = resolveCentralCompanyAccountAndDeposit({
      accountId,
      ownerCompany: veh?.ownerCompany,
      safeAccounts,
      safeDeposits
    });

    const {
      updatedAccounts,
      updatedDeposits,
      changedAccount,
      changedDeposit
    } = applyCentralCashFlowDelta({
      safeAccounts,
      safeDeposits,
      account: resolved.matchedAccount,
      deposit: resolved.matchedDeposit,
      amountDelta: -paidAmount,
      isUsageAdjustment: true
    });

    setAccounts(updatedAccounts);
    if (changedDeposit) {
      setCompanyDeposits(updatedDeposits);
      saveStoredCompanyDeposits(updatedDeposits);
    }

    const newFinance: OperationalFinance = {
      id: 'FIN-TAX-' + Date.now().toString().slice(-5),
      date: paymentDate,
      vehicleId: tax.vehicleId || '',
      nopol: tax.nopol || '',
      driverName: 'Admin Pajak',
      category: tax.documentType.includes('KIR') ? 'Uji KIR Dishub' : 'Pajak STNK Tahunan',
      type: 'expense',
      companyId: resolved.resolvedCompanyId,
      companyName: resolved.resolvedCompanyName,
      amount: paidAmount,
      description: `Pembayaran ${tax.documentType || 'Pajak'} ${tax.nopol}${resolved.resolvedCompanyName ? ` [${resolved.resolvedCompanyName}]` : ''}`,
      paymentMethod: resolved.matchedAccount ? 'Transfer Rekening Perusahaan' : 'Cash',
      status: 'approved',
      accountId: resolved.resolvedAccountId,
      accountName: resolved.resolvedAccountName,
      receiptProofUrl: proof
    };
    const updatedFinances = [newFinance, ...finances];
    setFinances(updatedFinances);

    createActivityLog(
      'tax',
      'status_change',
      'Pelunasan Pajak / KIR',
      `Pembayaran ${tax.documentType || 'Pajak'} unit ${tax.nopol} lunas sebesar ${formatRupiah(paidAmount)} melalui ${resolved.resolvedAccountName}.`,
      taxId,
      tax.nopol,
      { amount: paidAmount, account: resolved.resolvedAccountName, company: resolved.resolvedCompanyName, paymentDate },
      'success'
    );

    const updatedTaxObj = updatedTaxes.find(t => t.id === taxId);
    persistAll({
      taxes: updatedTaxes,
      finances: updatedFinances,
      accounts: updatedAccounts,
      companyDeposits: updatedDeposits
    });
    pushToGas('payTax', {
      taxId,
      paymentDate,
      amount: paidAmount,
      updatedTax: updatedTaxObj,
      newFinance,
      updatedAccount: changedAccount
    });
    if (changedAccount) pushToGas('updateAccount', changedAccount);
    if (changedDeposit) pushToGas('updateCompanyDeposit', changedDeposit);
    showToast(`Pajak ${tax.nopol} berhasil dibayarkan dari ${resolved.resolvedAccountName} & tersinkron ke Spreadsheet!`);
  };

  // --- Handlers: Fuel ---
  const handleAddFuelLog = (f: FuelLog) => {
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);

    // Update vehicle odometer if higher
    const updatedVehicles = vehicles.map(v => {
      if ((v.id === f.vehicleId || v.nopol === f.nopol) && f.odometer > v.currentOdometer) {
        return { ...v, currentOdometer: f.odometer };
      }
      return v;
    });
    setVehicles(updatedVehicles);

    // Centrally resolve Rekening Perusahaan & Deposit Perusahaan
    const veh = vehicles.find(v => v.id === f.vehicleId || v.nopol === f.nopol);
    const resolved = resolveCentralCompanyAccountAndDeposit({
      accountId: f.accountId,
      accountName: f.accountName,
      companyId: f.companyId,
      companyName: f.companyName,
      ownerCompany: veh?.ownerCompany,
      safeAccounts,
      safeDeposits
    });

    const enrichedFuel: FuelLog = {
      ...f,
      companyId: resolved.resolvedCompanyId || f.companyId,
      companyName: resolved.resolvedCompanyName || f.companyName,
      accountId: resolved.resolvedAccountId || f.accountId,
      accountName: resolved.resolvedAccountName
    };
    const updatedFuel = [enrichedFuel, ...fuelLogs];
    setFuelLogs(updatedFuel);

    const {
      updatedAccounts,
      updatedDeposits: updatedCompanyDeposits,
      changedAccount,
      changedDeposit: updatedDepObj
    } = applyCentralCashFlowDelta({
      safeAccounts,
      safeDeposits,
      account: resolved.matchedAccount,
      deposit: resolved.matchedDeposit,
      amountDelta: -(f.totalCost || 0),
      isUsageAdjustment: true
    });

    setAccounts(updatedAccounts);
    setCompanyDeposits(updatedCompanyDeposits);
    saveStoredCompanyDeposits(updatedCompanyDeposits);

    // Auto-create finance expense in Buku Kas Operasional centralized on Rekening Perusahaan
    const newFinance: OperationalFinance = {
      id: `FIN-BBM-${f.id}`,
      date: f.date,
      vehicleId: f.vehicleId,
      nopol: f.nopol,
      driverId: f.driverId,
      driverNip: f.driverNip,
      driverName: f.driverName,
      handoverBy: getCurrentLoggedInCashier(userRole),
      receivedBy: f.driverName,
      category: 'Biaya BBM / Solar',
      type: 'expense',
      companyId: resolved.resolvedCompanyId,
      companyName: resolved.resolvedCompanyName,
      amount: f.totalCost,
      description: `BBM ${f.fuelType} ${f.volumeLiters} Liter @ ${formatRupiah(f.pricePerLiter)} - SPBU: ${f.fuelStation || 'Umum'}${resolved.resolvedCompanyName ? ` [Rekening: ${resolved.resolvedAccountName}]` : ''}`,
      paymentMethod: f.paymentMethod || 'Rekening & Deposit Perusahaan',
      status: 'approved',
      receiptNumber: f.receiptNumber,
      receiptProofUrl: f.receiptProofUrl,
      accountId: resolved.resolvedAccountId,
      accountName: resolved.resolvedAccountName
    };
    const updatedFinances = [newFinance, ...asArray<OperationalFinance>(finances).filter(fin => fin.id !== newFinance.id)];
    setFinances(updatedFinances);

    createActivityLog(
      'fuel',
      'create',
      'Input Pengisian BBM Solar',
      `Pengisian solar ${f.nopol} oleh supir ${f.driverName} sebanyak ${f.volumeLiters}L (${formatRupiah(f.totalCost)}, Odo: ${f.odometer.toLocaleString()} KM) - Rekening: ${resolved.resolvedAccountName}.`,
      f.id,
      f.nopol,
      { volumeLiters: f.volumeLiters, totalCost: f.totalCost, odo: f.odometer, kmPerLiter: f.calculatedKmPerLiter, company: resolved.resolvedCompanyName, account: resolved.resolvedAccountName },
      'success'
    );

    persistAll({
      vehicles: updatedVehicles,
      fuelLogs: updatedFuel,
      finances: updatedFinances,
      accounts: updatedAccounts,
      companyDeposits: updatedCompanyDeposits
    });
    pushToGas('addFuelLog', enrichedFuel);
    pushToGas('addFinance', newFinance);
    if (updatedDepObj) pushToGas('updateCompanyDeposit', updatedDepObj);
    if (changedAccount) pushToGas('updateAccount', changedAccount);
    const updatedVeh = updatedVehicles.find(v => v.id === f.vehicleId || v.nopol === f.nopol);
    if (updatedVeh) pushToGas('updateVehicle', updatedVeh);
    showToast(`Pengisian BBM solar ${f.nopol} (${f.volumeLiters}L) tersimpan, Rekening Perusahaan (${resolved.resolvedAccountName}) & Spreadsheet tersinkron!`);
  };

  const handleUpdateFuelLog = (f: FuelLog) => {
    if (!f?.id) return;
    const targetId = String(f.id).trim();
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const oldLog = fuelLogs.find(item => String(item.id).trim() === targetId);

    const veh = vehicles.find(v => v.id === f.vehicleId || v.nopol === f.nopol);
    const oldVeh = oldLog ? vehicles.find(v => v.id === oldLog.vehicleId || v.nopol === oldLog.nopol) : undefined;

    // 1. Revert old deduction from Rekening Perusahaan & Deposit Perusahaan
    let workingAccounts = safeAccounts;
    let workingDeposits = safeDeposits;
    if (oldLog && (oldLog.totalCost || 0) > 0) {
      const oldResolved = resolveCentralCompanyAccountAndDeposit({
        accountId: oldLog.accountId,
        accountName: oldLog.accountName,
        companyId: oldLog.companyId,
        companyName: oldLog.companyName,
        ownerCompany: oldVeh?.ownerCompany,
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits
      });
      const reverted = applyCentralCashFlowDelta({
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits,
        account: oldResolved.matchedAccount,
        deposit: oldResolved.matchedDeposit,
        amountDelta: oldLog.totalCost || 0,
        isUsageAdjustment: true
      });
      workingAccounts = reverted.updatedAccounts;
      workingDeposits = reverted.updatedDeposits;
      if (reverted.changedAccount) pushToGas('updateAccount', reverted.changedAccount);
      if (reverted.changedDeposit) pushToGas('updateCompanyDeposit', reverted.changedDeposit);
    }

    // 2. Apply new deduction to Rekening Perusahaan & Deposit Perusahaan
    const newResolved = resolveCentralCompanyAccountAndDeposit({
      accountId: f.accountId,
      accountName: f.accountName,
      companyId: f.companyId,
      companyName: f.companyName,
      ownerCompany: veh?.ownerCompany,
      safeAccounts: workingAccounts,
      safeDeposits: workingDeposits
    });

    const applied = applyCentralCashFlowDelta({
      safeAccounts: workingAccounts,
      safeDeposits: workingDeposits,
      account: newResolved.matchedAccount,
      deposit: newResolved.matchedDeposit,
      amountDelta: -(f.totalCost || 0),
      isUsageAdjustment: true
    });
    const updatedAccounts = applied.updatedAccounts;
    const updatedCompanyDeposits = applied.updatedDeposits;
    if (applied.changedAccount) pushToGas('updateAccount', applied.changedAccount);
    if (applied.changedDeposit) pushToGas('updateCompanyDeposit', applied.changedDeposit);

    setAccounts(updatedAccounts);
    setCompanyDeposits(updatedCompanyDeposits);
    saveStoredCompanyDeposits(updatedCompanyDeposits);

    const enrichedFuel: FuelLog = {
      ...f,
      companyId: newResolved.resolvedCompanyId || f.companyId,
      companyName: newResolved.resolvedCompanyName || f.companyName,
      accountId: newResolved.resolvedAccountId || f.accountId,
      accountName: newResolved.resolvedAccountName
    };
    const updated = fuelLogs.map(item => (String(item.id).trim() === targetId ? enrichedFuel : item));
    setFuelLogs(updated);

    // Update linked finance record in Buku Kas Operasional (preserve original Admin Kasir Pool inputter)
    const linkedFinanceId = `FIN-BBM-${targetId}`;
    const existingFinRecord = asArray<OperationalFinance>(finances).find(fin => fin.id === linkedFinanceId);
    const linkedFinance: OperationalFinance = {
      id: linkedFinanceId,
      date: f.date,
      vehicleId: f.vehicleId,
      nopol: f.nopol,
      driverId: f.driverId,
      driverNip: f.driverNip,
      driverName: f.driverName,
      handoverBy: existingFinRecord?.handoverBy || getCurrentLoggedInCashier(userRole),
      receivedBy: f.driverName,
      category: 'Biaya BBM / Solar',
      type: 'expense',
      companyId: newResolved.resolvedCompanyId,
      companyName: newResolved.resolvedCompanyName,
      amount: f.totalCost,
      description: `BBM ${f.fuelType} ${f.volumeLiters} Liter @ ${formatRupiah(f.pricePerLiter)} - SPBU: ${f.fuelStation || 'Umum'}${newResolved.resolvedCompanyName ? ` [Rekening: ${newResolved.resolvedAccountName}]` : ''}`,
      paymentMethod: f.paymentMethod || 'Rekening & Deposit Perusahaan',
      status: 'approved',
      receiptNumber: f.receiptNumber,
      receiptProofUrl: f.receiptProofUrl,
      accountId: newResolved.resolvedAccountId,
      accountName: newResolved.resolvedAccountName
    };
    const existingFin = Boolean(existingFinRecord);
    const updatedFinances = existingFin
      ? asArray<OperationalFinance>(finances).map(fin => (fin.id === linkedFinanceId ? linkedFinance : fin))
      : [linkedFinance, ...asArray<OperationalFinance>(finances)];
    setFinances(updatedFinances);

    createActivityLog(
      'fuel',
      'update',
      'Ubah Data Pengisian Solar',
      `Pembaruan log BBM unit ${f.nopol} (${f.volumeLiters}L, ${formatRupiah(f.totalCost)}) pada ${newResolved.resolvedAccountName}.`,
      f.id,
      f.nopol,
      undefined,
      'primary'
    );
    persistAll({
      fuelLogs: updated,
      finances: updatedFinances,
      accounts: updatedAccounts,
      companyDeposits: updatedCompanyDeposits
    });
    pushToGas('updateFuelLog', enrichedFuel);
    pushToGas(existingFin ? 'updateFinance' : 'addFinance', linkedFinance);
    showToast(`Log BBM solar ${f.nopol}, Rekening Perusahaan & Buku Kas berhasil diperbarui!`);
  };

  const handleDeleteFuelLog = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const target = fuelLogs.find(f => String(f.id).trim() === targetId);
    const updated = fuelLogs.filter(f => String(f.id).trim() !== targetId);
    setFuelLogs(updated);

    let updatedAccounts = safeAccounts;
    let updatedCompanyDeposits = safeDeposits;
    if (target && target.totalCost > 0) {
      const veh = vehicles.find(v => v.id === target.vehicleId || v.nopol === target.nopol);
      const resolved = resolveCentralCompanyAccountAndDeposit({
        accountId: target.accountId,
        accountName: target.accountName,
        companyId: target.companyId,
        companyName: target.companyName,
        ownerCompany: veh?.ownerCompany,
        safeAccounts,
        safeDeposits
      });
      const refunded = applyCentralCashFlowDelta({
        safeAccounts,
        safeDeposits,
        account: resolved.matchedAccount,
        deposit: resolved.matchedDeposit,
        amountDelta: target.totalCost,
        isUsageAdjustment: true
      });
      updatedAccounts = refunded.updatedAccounts;
      updatedCompanyDeposits = refunded.updatedDeposits;
      setAccounts(updatedAccounts);
      setCompanyDeposits(updatedCompanyDeposits);
      saveStoredCompanyDeposits(updatedCompanyDeposits);
      if (refunded.changedAccount) pushToGas('updateAccount', refunded.changedAccount);
      if (refunded.changedDeposit) pushToGas('updateCompanyDeposit', refunded.changedDeposit);
    }

    const linkedFinanceId = `FIN-BBM-${targetId}`;
    const updatedFinances = asArray<OperationalFinance>(finances).filter(
      fin => String(fin.id).trim() !== linkedFinanceId
    );
    setFinances(updatedFinances);

    createActivityLog(
      'fuel',
      'delete',
      'Hapus Log Pengisian Solar',
      `Penghapusan log pengisian solar unit ${target?.nopol || targetId} & pengembalian saldo Rekening Perusahaan.`,
      targetId,
      target?.nopol || targetId,
      undefined,
      'danger'
    );
    persistAll({
      fuelLogs: updated,
      finances: updatedFinances,
      accounts: updatedAccounts,
      companyDeposits: updatedCompanyDeposits
    });
    pushToGas('deleteFuelLog', { id: targetId });
    pushToGas('deleteFinance', { id: linkedFinanceId });
    showToast(`Log BBM ${target?.nopol || targetId} dihapus & saldo Rekening Perusahaan dikembalikan`, 'info');
  };

  // --- Handlers: Finance (Centralized Cash Flow Ledger) ---
  const handleAddFinance = (fin: OperationalFinance) => {
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const veh = vehicles.find(v => v.id === fin.vehicleId || v.nopol === fin.nopol);

    const resolved = resolveCentralCompanyAccountAndDeposit({
      accountId: fin.accountId,
      accountName: fin.accountName,
      companyId: fin.companyId,
      companyName: fin.companyName,
      ownerCompany: veh?.ownerCompany,
      safeAccounts,
      safeDeposits
    });

    const enrichedFinance: OperationalFinance = {
      ...fin,
      handoverBy: fin.handoverBy && fin.handoverBy.trim() ? fin.handoverBy : getCurrentLoggedInCashier(userRole),
      accountId: resolved.resolvedAccountId || fin.accountId,
      accountName: resolved.resolvedAccountName,
      companyId: resolved.resolvedCompanyId || fin.companyId,
      companyName: resolved.resolvedCompanyName || fin.companyName
    };

    const updatedFinances = [enrichedFinance, ...finances];
    setFinances(updatedFinances);

    const amountDelta = fin.type === 'income' ? fin.amount : -fin.amount;
    const {
      updatedAccounts,
      updatedDeposits,
      changedAccount,
      changedDeposit
    } = applyCentralCashFlowDelta({
      safeAccounts,
      safeDeposits,
      account: resolved.matchedAccount,
      deposit: resolved.matchedDeposit,
      amountDelta,
      isUsageAdjustment: fin.type === 'expense'
    });

    setAccounts(updatedAccounts);
    setCompanyDeposits(updatedDeposits);
    saveStoredCompanyDeposits(updatedDeposits);

    createActivityLog(
      'finance',
      'create',
      fin.type === 'income' ? 'Pemasukan Kas Rekening Perusahaan' : 'Pengeluaran Kas Rekening Perusahaan',
      `Pencatatan ${fin.type === 'income' ? 'pemasukan' : 'pengeluaran'} [${fin.category}] sebesar ${formatRupiah(fin.amount)} (${fin.description}) pada Rekening: ${resolved.resolvedAccountName}${resolved.resolvedCompanyName ? ` [${resolved.resolvedCompanyName}]` : ''}.`,
      enrichedFinance.id,
      enrichedFinance.nopol || enrichedFinance.category,
      {
        type: enrichedFinance.type,
        amount: enrichedFinance.amount,
        category: enrichedFinance.category,
        account: resolved.resolvedAccountName,
        company: resolved.resolvedCompanyName,
        hasReceipt: Boolean(enrichedFinance.receiptProofUrl)
      },
      fin.type === 'income' ? 'success' : 'warning'
    );

    persistAll({
      finances: updatedFinances,
      accounts: updatedAccounts,
      companyDeposits: updatedDeposits
    });
    pushToGas('addFinance', enrichedFinance);
    if (changedAccount) pushToGas('updateAccount', changedAccount);
    if (changedDeposit) pushToGas('updateCompanyDeposit', changedDeposit);
    showToast(`Transaksi ${fin.category} (${formatRupiah(fin.amount)}) tercatat pada ${resolved.resolvedAccountName} & tersinkron ke Spreadsheet!`);
  };

  const handleUpdateFinance = (fin: OperationalFinance) => {
    if (!fin?.id) return;
    const targetId = String(fin.id).trim();
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const oldFin = finances.find(item => String(item.id).trim() === targetId);
    const veh = vehicles.find(v => v.id === fin.vehicleId || v.nopol === fin.nopol);
    const oldVeh = oldFin ? vehicles.find(v => v.id === oldFin.vehicleId || v.nopol === oldFin.nopol) : undefined;

    let workingAccounts = safeAccounts;
    let workingDeposits = safeDeposits;

    // 1. Revert old transaction delta if amount/type/account/company changed
    if (oldFin && (oldFin.amount || 0) > 0) {
      const oldResolved = resolveCentralCompanyAccountAndDeposit({
        accountId: oldFin.accountId,
        accountName: oldFin.accountName,
        companyId: oldFin.companyId,
        companyName: oldFin.companyName,
        ownerCompany: oldVeh?.ownerCompany,
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits
      });
      const revertDelta = oldFin.type === 'income' ? -(oldFin.amount || 0) : (oldFin.amount || 0);
      const reverted = applyCentralCashFlowDelta({
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits,
        account: oldResolved.matchedAccount,
        deposit: oldResolved.matchedDeposit,
        amountDelta: revertDelta,
        isUsageAdjustment: oldFin.type === 'expense'
      });
      workingAccounts = reverted.updatedAccounts;
      workingDeposits = reverted.updatedDeposits;
      if (reverted.changedAccount) pushToGas('updateAccount', reverted.changedAccount);
      if (reverted.changedDeposit) pushToGas('updateCompanyDeposit', reverted.changedDeposit);
    }

    // 2. Apply new transaction delta
    const newResolved = resolveCentralCompanyAccountAndDeposit({
      accountId: fin.accountId,
      accountName: fin.accountName,
      companyId: fin.companyId,
      companyName: fin.companyName,
      ownerCompany: veh?.ownerCompany,
      safeAccounts: workingAccounts,
      safeDeposits: workingDeposits
    });

    const newDelta = fin.type === 'income' ? (fin.amount || 0) : -(fin.amount || 0);
    const applied = applyCentralCashFlowDelta({
      safeAccounts: workingAccounts,
      safeDeposits: workingDeposits,
      account: newResolved.matchedAccount,
      deposit: newResolved.matchedDeposit,
      amountDelta: newDelta,
      isUsageAdjustment: fin.type === 'expense'
    });

    const updatedAccounts = applied.updatedAccounts;
    const updatedDeposits = applied.updatedDeposits;
    setAccounts(updatedAccounts);
    setCompanyDeposits(updatedDeposits);
    saveStoredCompanyDeposits(updatedDeposits);
    if (applied.changedAccount) pushToGas('updateAccount', applied.changedAccount);
    if (applied.changedDeposit) pushToGas('updateCompanyDeposit', applied.changedDeposit);

    const enrichedFinance: OperationalFinance = {
      ...fin,
      accountId: newResolved.resolvedAccountId || fin.accountId,
      accountName: newResolved.resolvedAccountName,
      companyId: newResolved.resolvedCompanyId || fin.companyId,
      companyName: newResolved.resolvedCompanyName || fin.companyName
    };

    const updated = finances.map(item => (String(item.id).trim() === targetId ? enrichedFinance : item));
    setFinances(updated);

    createActivityLog(
      'finance',
      'update',
      'Ubah Transaksi Kas Rekening Perusahaan',
      `Pembaruan catatan transaksi ${fin.category} (${formatRupiah(fin.amount)}) pada ${newResolved.resolvedAccountName}.`,
      fin.id,
      fin.category,
      undefined,
      'primary'
    );
    persistAll({
      finances: updated,
      accounts: updatedAccounts,
      companyDeposits: updatedDeposits
    });
    pushToGas('updateFinance', enrichedFinance);
    showToast(`Data transaksi ${fin.category} & saldo Rekening Perusahaan berhasil diperbarui!`);
  };

  const handleDeleteFinance = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const target = finances.find(f => String(f.id).trim() === targetId);
    const updated = finances.filter(f => String(f.id).trim() !== targetId);
    setFinances(updated);

    let updatedAccounts = safeAccounts;
    let updatedDeposits = safeDeposits;
    if (target && target.amount > 0) {
      const veh = vehicles.find(v => v.id === target.vehicleId || v.nopol === target.nopol);
      const resolved = resolveCentralCompanyAccountAndDeposit({
        accountId: target.accountId,
        accountName: target.accountName,
        companyId: target.companyId,
        companyName: target.companyName,
        ownerCompany: veh?.ownerCompany,
        safeAccounts,
        safeDeposits
      });
      const revertDelta = target.type === 'income' ? -target.amount : target.amount;
      const reverted = applyCentralCashFlowDelta({
        safeAccounts,
        safeDeposits,
        account: resolved.matchedAccount,
        deposit: resolved.matchedDeposit,
        amountDelta: revertDelta,
        isUsageAdjustment: target.type === 'expense'
      });
      updatedAccounts = reverted.updatedAccounts;
      updatedDeposits = reverted.updatedDeposits;
      setAccounts(updatedAccounts);
      setCompanyDeposits(updatedDeposits);
      saveStoredCompanyDeposits(updatedDeposits);
      if (reverted.changedAccount) pushToGas('updateAccount', reverted.changedAccount);
      if (reverted.changedDeposit) pushToGas('updateCompanyDeposit', reverted.changedDeposit);
    }

    createActivityLog(
      'finance',
      'delete',
      'Hapus Transaksi Keuangan',
      `Penghapusan catatan transaksi ${target?.category || ''} sebesar ${formatRupiah(target?.amount || 0)} & sinkronisasi saldo Rekening Perusahaan.`,
      targetId,
      target?.category || targetId,
      undefined,
      'danger'
    );
    persistAll({ finances: updated, accounts: updatedAccounts, companyDeposits: updatedDeposits });
    pushToGas('deleteFinance', { id: targetId });
    showToast(`Transaksi ${target?.category || targetId} dihapus & saldo Rekening Perusahaan disesuaikan`, 'info');
  };

  // --- Handlers: Corporate Client Deposits ---
  const handleAddCompanyDeposit = (dep: CompanyDeposit) => {
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const updated = [dep, ...safeDeposits];
    setCompanyDeposits(updated);
    saveStoredCompanyDeposits(updated);

    let updatedAccounts = safeAccounts;
    let targetAccount = safeAccounts.find(
      a =>
        a.companyId === dep.id ||
        (a.companyName && a.companyName.toLowerCase() === dep.companyName.toLowerCase())
    );
    let newlyCreatedAccount: FinancialAccount | undefined;
    let changedExistingAccount: FinancialAccount | undefined;

    if (!targetAccount) {
      // Automatically create a dedicated Rekening Perusahaan for this company so all its cash flows are centralized
      newlyCreatedAccount = {
        id: `ACC-${dep.companyCode || Date.now().toString().slice(-4)}`,
        accountName: `Rekening Operasional ${dep.companyName}`,
        accountNumber: `GIRO-${dep.companyCode || 'CORP'}`,
        bankOrProvider: 'Rekening Bank Perusahaan',
        accountType: 'bank',
        companyId: dep.id,
        companyName: dep.companyName,
        initialBalance: Number(dep.initialDeposit) || 0,
        currentBalance: Number(dep.currentBalance ?? dep.initialDeposit) || 0,
        isActive: true,
        color: '#2563eb',
        notes: `Rekening terpusat untuk arus kas & deposit ${dep.companyName}`,
        createdAt: new Date().toISOString().slice(0, 10)
      };
      targetAccount = newlyCreatedAccount;
      updatedAccounts = [newlyCreatedAccount, ...safeAccounts];
      setAccounts(updatedAccounts);
    } else if ((dep.initialDeposit || 0) > 0) {
      updatedAccounts = safeAccounts.map(a => {
        if (a.id === targetAccount?.id) {
          const nextAcc = {
            ...a,
            companyId: dep.id,
            companyName: dep.companyName,
            currentBalance: (Number(a.currentBalance) || 0) + (Number(dep.initialDeposit) || 0)
          };
          changedExistingAccount = nextAcc;
          return nextAcc;
        }
        return a;
      });
      setAccounts(updatedAccounts);
    }

    let updatedFinances = asArray<OperationalFinance>(finances);
    let initialDepositTx: OperationalFinance | undefined;
    let updatedTopUps = asArray<DepositTopUpRecord>(depositTopUps);
    let initialTopUpRec: DepositTopUpRecord | undefined;

    if ((dep.initialDeposit || 0) > 0) {
      const today = new Date().toISOString().slice(0, 10);
      initialDepositTx = {
        id: `FIN-INITDEP-${dep.id}`,
        date: today,
        vehicleId: 'POOL-GENERAL',
        nopol: 'KAS REKENING PERUSAHAAN',
        driverName: dep.picName || 'PIC Perusahaan',
        category: 'Top-Up Saldo Deposit Rekanan',
        type: 'income',
        incomeSourceType: 'deposit_topup',
        companyId: dep.id,
        companyName: dep.companyName,
        customerOrPayer: dep.companyName,
        amount: Number(dep.initialDeposit) || 0,
        tripCode: `INIT-${dep.companyCode}`,
        description: `Setoran Saldo Deposit Awal ${dep.companyName} (${dep.companyCode}) Masuk ke Rekening Perusahaan (${targetAccount.accountName})`,
        paymentMethod: 'Transfer Rekening Perusahaan',
        status: 'approved',
        receiptNumber: `SETOR-AWAL-${dep.companyCode}`,
        accountId: targetAccount.id,
        accountName: targetAccount.accountName,
        isReceiptVerified: true
      };
      updatedFinances = [initialDepositTx, ...updatedFinances.filter(f => f.id !== initialDepositTx?.id)];
      setFinances(updatedFinances);

      initialTopUpRec = {
        id: `TOP-INIT-${dep.id}`,
        companyId: dep.id,
        companyName: dep.companyName,
        date: today,
        amount: Number(dep.initialDeposit) || 0,
        transferProofNumber: `SETOR-AWAL-${dep.companyCode}`,
        bankAccountId: targetAccount.id,
        bankAccountName: targetAccount.accountName,
        paymentMethod: 'Transfer Rekening Perusahaan',
        notes: `Setoran deposit awal registrasi perusahaan ${dep.companyName}`,
        createdAt: today
      };
      updatedTopUps = [initialTopUpRec, ...updatedTopUps];
      setDepositTopUps(updatedTopUps);
      saveStoredDepositTopUpHistory(updatedTopUps);
    }

    createActivityLog(
      'finance',
      'create',
      'Tambah Perusahaan Deposit & Rekening Terpusat',
      `Pendaftaran perusahaan deposit baru: ${dep.companyName} (${dep.companyCode}) dengan saldo awal ${formatRupiah(dep.initialDeposit)} terpusat pada rekening ${targetAccount.accountName}.`,
      dep.id,
      dep.companyName,
      { initialDeposit: dep.initialDeposit, pic: dep.picName, account: targetAccount.accountName },
      'success'
    );

    persistAll({
      companyDeposits: updated,
      accounts: updatedAccounts,
      finances: updatedFinances,
      depositTopUps: updatedTopUps
    });
    pushToGas('addCompanyDeposit', dep);
    if (newlyCreatedAccount) pushToGas('addAccount', newlyCreatedAccount);
    if (changedExistingAccount) pushToGas('updateAccount', changedExistingAccount);
    if (initialDepositTx) pushToGas('addFinance', initialDepositTx);
    if (initialTopUpRec) pushToGas('addDepositTopUp', initialTopUpRec);
    showToast(`Perusahaan ${dep.companyName} & Rekening Terpusat (${targetAccount.accountName}) berhasil disimpan ke Spreadsheet!`);
  };

  const handleUpdateCompanyDeposit = (dep: CompanyDeposit) => {
    if (!dep?.id) return;
    const targetId = String(dep.id).trim();
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const updated = safeDeposits.map(c => (String(c.id).trim() === targetId ? dep : c));
    setCompanyDeposits(updated);
    saveStoredCompanyDeposits(updated);
    createActivityLog(
      'finance',
      'update',
      'Ubah Profil Rekanan Deposit',
      `Pembaruan data profil rekanan deposit: ${dep.companyName}.`,
      dep.id,
      dep.companyName,
      undefined,
      'primary'
    );
    persistAll({ companyDeposits: updated });
    pushToGas('updateCompanyDeposit', dep);
    showToast(`Data rekanan ${dep.companyName} berhasil diperbarui!`);
  };

  const handleDeleteCompanyDeposit = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const target = safeDeposits.find(c => String(c.id).trim() === targetId);
    const updated = safeDeposits.filter(c => String(c.id).trim() !== targetId);
    setCompanyDeposits(updated);
    saveStoredCompanyDeposits(updated);
    createActivityLog(
      'finance',
      'delete',
      'Hapus Rekanan Deposit',
      `Penghapusan akun rekanan deposit: ${target?.companyName || targetId}.`,
      targetId,
      target?.companyName || targetId,
      undefined,
      'danger'
    );
    persistAll({ companyDeposits: updated });
    pushToGas('deleteCompanyDeposit', { id: targetId });
    showToast('Rekanan deposit dihapus', 'info');
  };

  const handleTopUpCompanyDeposit = (
    companyId: string,
    amount: number,
    paymentMethod: string,
    accountId: string,
    notes: string,
    receiptProofUrl?: string
  ) => {
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const targetComp = safeDeposits.find(c => c.id === companyId);

    const resolved = resolveCentralCompanyAccountAndDeposit({
      accountId,
      companyId,
      companyName: targetComp?.companyName,
      safeAccounts,
      safeDeposits
    });

    const today = new Date().toISOString().slice(0, 10);
    let updatedDepObj: CompanyDeposit | undefined;
    const updatedDeposits = safeDeposits.map(c => {
      if (c.id === companyId) {
        const nextBal = (Number(c.currentBalance) || 0) + amount;
        const nextDep: CompanyDeposit = {
          ...c,
          currentBalance: nextBal,
          totalTopUp: (Number(c.totalTopUp) || 0) + amount,
          lastTopUpDate: today,
          status:
            nextBal <= 0
              ? 'depleted'
              : nextBal <= (c.minimumBalanceWarning || 0)
              ? 'warning'
              : 'active'
        };
        updatedDepObj = nextDep;
        return nextDep;
      }
      return c;
    });
    setCompanyDeposits(updatedDeposits);
    saveStoredCompanyDeposits(updatedDeposits);

    let updatedAccObj: FinancialAccount | undefined;
    const targetAccountId = resolved.matchedAccount?.id || accountId;
    const selectedAccName = resolved.resolvedAccountName;
    const updatedAccounts = safeAccounts.map(a => {
      if (a.id === targetAccountId) {
        const nextAcc = { ...a, currentBalance: (Number(a.currentBalance) || 0) + amount };
        updatedAccObj = nextAcc;
        return nextAcc;
      }
      return a;
    });
    setAccounts(updatedAccounts);

    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const proofNumber = 'SETOR-' + Date.now().toString().slice(-5);

    // Auto-create top-up income transaction in Buku Kas Operasional
    const topUpTx: OperationalFinance = {
      id: 'TOPUP-' + Date.now().toString().slice(-5),
      date: today,
      vehicleId: 'POOL-GENERAL',
      nopol: 'KAS REKENING PERUSAHAAN',
      driverName: targetComp?.picName || 'PIC Rekanan',
      category: 'Top-Up Saldo Deposit Rekanan',
      type: 'income',
      incomeSourceType: 'deposit_topup',
      companyId,
      companyName: targetComp?.companyName,
      customerOrPayer: targetComp?.companyName,
      amount,
      tripCode: 'DEP-' + Date.now().toString().slice(-6),
      description: `${notes || `Top-up dana deposit operasional ${targetComp?.companyName}`} (Masuk ke Rekening: ${selectedAccName})`,
      paymentMethod,
      status: 'approved',
      receiptNumber: proofNumber,
      accountId: targetAccountId,
      accountName: selectedAccName,
      receiptProofUrl,
      isReceiptVerified: true,
      receiptVerifiedBy: `Auditor (${userRole.toUpperCase()})`,
      receiptVerifiedAt: timestamp
    };
    const updatedFinances = [topUpTx, ...finances];
    setFinances(updatedFinances);

    // Also record in Riwayat Top-Up Deposit (depositTopUps)
    const topUpRecord: DepositTopUpRecord = {
      id: 'TOP-' + Date.now().toString().slice(-6),
      companyId,
      companyName: targetComp?.companyName || '',
      date: today,
      amount,
      transferProofNumber: proofNumber,
      bankAccountId: targetAccountId,
      bankAccountName: selectedAccName,
      paymentMethod,
      receiptProofUrl,
      notes: notes || `Top-up saldo deposit operasional ${targetComp?.companyName}`,
      createdAt: today
    };
    const updatedTopUps = [topUpRecord, ...asArray<DepositTopUpRecord>(depositTopUps)];
    setDepositTopUps(updatedTopUps);
    saveStoredDepositTopUpHistory(updatedTopUps);

    createActivityLog(
      'finance',
      'create',
      'Top-Up Deposit Masuk ke Rekening Perusahaan',
      `Penerimaan dana top-up deposit ${targetComp?.companyName} sebesar ${formatRupiah(amount)} via ${paymentMethod} masuk ke Rekening Perusahaan ${selectedAccName}.`,
      topUpTx.id,
      targetComp?.companyName || 'Deposit Rekanan',
      { amount, company: targetComp?.companyName, account: selectedAccName },
      'success'
    );

    persistAll({
      finances: updatedFinances,
      accounts: updatedAccounts,
      companyDeposits: updatedDeposits,
      depositTopUps: updatedTopUps
    });
    pushToGas('topUpCompanyDeposit', {
      companyId,
      amount,
      paymentMethod,
      accountId: targetAccountId,
      notes,
      updatedDeposit: updatedDepObj,
      topUpTx,
      updatedAccount: updatedAccObj
    });
    pushToGas('addDepositTopUp', topUpRecord);
    if (updatedDepObj) pushToGas('updateCompanyDeposit', updatedDepObj);
    if (updatedAccObj) pushToGas('updateAccount', updatedAccObj);
    pushToGas('addFinance', topUpTx);
    showToast(`Top-Up ${formatRupiah(amount)} untuk ${targetComp?.companyName} masuk ke ${selectedAccName} & tersimpan di Spreadsheet!`);
  };

  // --- Handlers: Accounts (Rekening Perusahaan & Kas) ---
  const handleAddAccount = (acc: FinancialAccount) => {
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const matchedComp = safeDeposits.find(
      c =>
        (acc.companyId && c.id === acc.companyId) ||
        (acc.companyName && c.companyName.toLowerCase() === acc.companyName.toLowerCase())
    );
    const enrichedAcc: FinancialAccount = {
      ...acc,
      companyId: acc.companyId || matchedComp?.id,
      companyName: acc.companyName || matchedComp?.companyName || 'PT Transindo Logistik'
    };
    const updatedAcc = [enrichedAcc, ...accounts];
    setAccounts(updatedAcc);

    let updatedFinances = asArray<OperationalFinance>(finances);
    let initAccFinance: OperationalFinance | undefined;
    if ((enrichedAcc.initialBalance || 0) > 0) {
      initAccFinance = {
        id: `FIN-INITACC-${enrichedAcc.id}`,
        date: enrichedAcc.createdAt || new Date().toISOString().slice(0, 10),
        vehicleId: 'POOL-GENERAL',
        nopol: 'KAS REKENING PERUSAHAAN',
        driverName: 'Kasir / Finance',
        category: 'Saldo Awal Rekening Perusahaan' as any,
        type: 'income',
        incomeSourceType: 'non_rental',
        companyId: enrichedAcc.companyId,
        companyName: enrichedAcc.companyName,
        customerOrPayer: enrichedAcc.companyName,
        amount: Number(enrichedAcc.initialBalance) || 0,
        tripCode: `OPEN-${enrichedAcc.id}`,
        description: `Pembukaan Saldo Awal Rekening Perusahaan: ${enrichedAcc.accountName} (${enrichedAcc.bankOrProvider} - ${enrichedAcc.accountNumber})`,
        paymentMethod: 'Saldo Awal Rekening',
        status: 'approved',
        receiptNumber: `OPEN-${enrichedAcc.accountNumber}`,
        accountId: enrichedAcc.id,
        accountName: enrichedAcc.accountName,
        isReceiptVerified: true
      };
      updatedFinances = [initAccFinance, ...updatedFinances];
      setFinances(updatedFinances);
    }

    createActivityLog(
      'finance',
      'create',
      'Tambah Rekening Perusahaan',
      `Pembuatan master rekening perusahaan baru: ${enrichedAcc.accountName} [${enrichedAcc.companyName}] (Saldo awal: ${formatRupiah(enrichedAcc.currentBalance)}).`,
      enrichedAcc.id,
      enrichedAcc.accountName,
      { balance: enrichedAcc.currentBalance, type: enrichedAcc.accountType, company: enrichedAcc.companyName },
      'success'
    );
    persistAll({ accounts: updatedAcc, finances: updatedFinances });
    pushToGas('addAccount', enrichedAcc);
    if (initAccFinance) pushToGas('addFinance', initAccFinance);
    showToast(`Rekening Perusahaan ${enrichedAcc.accountName} berhasil ditambahkan & tersimpan di Spreadsheet!`);
  };

  const handleUpdateAccount = (acc: FinancialAccount) => {
    if (!acc?.id) return;
    const targetId = String(acc.id).trim();
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const matchedComp = safeDeposits.find(
      c =>
        (acc.companyId && c.id === acc.companyId) ||
        (acc.companyName && c.companyName.toLowerCase() === acc.companyName.toLowerCase())
    );
    const enrichedAcc: FinancialAccount = {
      ...acc,
      companyId: acc.companyId || matchedComp?.id,
      companyName: acc.companyName || matchedComp?.companyName || 'PT Transindo Logistik'
    };
    const updatedAcc = accounts.map(a => (String(a.id).trim() === targetId ? enrichedAcc : a));
    setAccounts(updatedAcc);
    createActivityLog(
      'finance',
      'update',
      'Ubah Data Rekening Perusahaan',
      `Pembaruan informasi rekening perusahaan ${enrichedAcc.accountName} (Saldo: ${formatRupiah(enrichedAcc.currentBalance)}).`,
      enrichedAcc.id,
      enrichedAcc.accountName,
      undefined,
      'primary'
    );
    persistAll({ accounts: updatedAcc });
    pushToGas('updateAccount', enrichedAcc);
    showToast(`Rekening Perusahaan ${enrichedAcc.accountName} berhasil diperbarui!`);
  };

  const handleDeleteAccount = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const target = accounts.find(a => String(a.id).trim() === targetId);
    const updatedAcc = accounts.filter(a => String(a.id).trim() !== targetId);
    setAccounts(updatedAcc);
    createActivityLog(
      'finance',
      'delete',
      'Hapus Rekening Perusahaan',
      `Penghapusan akun rekening perusahaan ${target?.accountName || targetId}.`,
      targetId,
      target?.accountName || targetId,
      undefined,
      'danger'
    );
    persistAll({ accounts: updatedAcc });
    pushToGas('deleteAccount', { id: targetId });
    showToast('Rekening perusahaan berhasil dihapus', 'info');
  };

  const handleTransferBalance = (fromAccId: string, toAccId: string, amount: number, notes: string) => {
    const fromAcc = accounts.find(a => a.id === fromAccId);
    const toAcc = accounts.find(a => a.id === toAccId);

    let updatedFromAcc: FinancialAccount | undefined;
    let updatedToAcc: FinancialAccount | undefined;
    const updatedAcc = accounts.map(a => {
      if (a.id === fromAccId) {
        updatedFromAcc = { ...a, currentBalance: a.currentBalance - amount };
        return updatedFromAcc;
      }
      if (a.id === toAccId) {
        updatedToAcc = { ...a, currentBalance: a.currentBalance + amount };
        return updatedToAcc;
      }
      return a;
    });
    setAccounts(updatedAcc);

    const today = new Date().toISOString().split('T')[0];
    const trfCode = 'TRF-' + Date.now().toString().slice(-5);

    // Catat mutasi keluar dari rekening asal & mutasi masuk ke rekening tujuan
    const transferOutTx: OperationalFinance = {
      id: `FIN-TRFOUT-${Date.now().toString().slice(-5)}`,
      date: today,
      vehicleId: 'POOL-GENERAL',
      nopol: 'MUTASI REKENING',
      driverName: 'Kasir / Finance',
      category: 'Mutasi Keluar Antar Rekening' as any,
      type: 'expense',
      companyId: fromAcc?.companyId,
      companyName: fromAcc?.companyName,
      amount,
      tripCode: trfCode,
      description: `Mutasi Saldo Keluar: ${fromAcc?.accountName || fromAccId} -> ${toAcc?.accountName || toAccId} (${notes || 'Transfer internal'})`,
      paymentMethod: 'Transfer Rekening Perusahaan',
      status: 'approved',
      receiptNumber: trfCode,
      accountId: fromAccId,
      accountName: fromAcc?.accountName,
      isReceiptVerified: true
    };

    const transferInTx: OperationalFinance = {
      id: `FIN-TRFIN-${Date.now().toString().slice(-5)}`,
      date: today,
      vehicleId: 'POOL-GENERAL',
      nopol: 'MUTASI REKENING',
      driverName: 'Kasir / Finance',
      category: 'Mutasi Masuk Antar Rekening' as any,
      type: 'income',
      incomeSourceType: 'non_rental',
      companyId: toAcc?.companyId,
      companyName: toAcc?.companyName,
      amount,
      tripCode: trfCode,
      description: `Mutasi Saldo Masuk: Dari ${fromAcc?.accountName || fromAccId} ke ${toAcc?.accountName || toAccId} (${notes || 'Transfer internal'})`,
      paymentMethod: 'Transfer Rekening Perusahaan',
      status: 'approved',
      receiptNumber: trfCode,
      accountId: toAccId,
      accountName: toAcc?.accountName,
      isReceiptVerified: true
    };

    const updatedFin = [transferInTx, transferOutTx, ...finances];
    setFinances(updatedFin);

    createActivityLog(
      'finance',
      'transfer',
      'Mutasi Saldo Antar Rekening Perusahaan',
      `Transfer saldo ${formatRupiah(amount)} dari ${fromAcc?.accountName || fromAccId} ke ${toAcc?.accountName || toAccId} (${notes}).`,
      fromAccId,
      `${fromAcc?.accountName || fromAccId} -> ${toAcc?.accountName || toAccId}`,
      { from: fromAcc?.accountName, to: toAcc?.accountName, amount, notes },
      'primary'
    );

    persistAll({ finances: updatedFin, accounts: updatedAcc });
    pushToGas('transferBalance', { fromAccountId: fromAccId, toAccountId: toAccId, amount, notes });
    if (updatedFromAcc) pushToGas('updateAccount', updatedFromAcc);
    if (updatedToAcc) pushToGas('updateAccount', updatedToAcc);
    pushToGas('addFinance', transferOutTx);
    pushToGas('addFinance', transferInTx);
    showToast(`Mutasi ${formatRupiah(amount)} dari ${fromAcc?.accountName} ke ${toAcc?.accountName} berhasil disinkronkan!`);
  };

  // --- Handlers: Non-Rental Categories (Master Data) ---
  const handleAddNonRentalCategory = (cat: NonRentalIncomeCategory) => {
    const updated = [cat, ...nonRentalCategories];
    setNonRentalCategories(updated);
    saveStoredNonRentalCategories(updated);
    createActivityLog(
      'master_data',
      'create',
      'Tambah Master Non-Sewa',
      `Penambahan master kategori non-sewa [${cat.code}] ${cat.name} (Tarif acuan: ${formatRupiah(cat.defaultAmount || 0)}).`,
      cat.id,
      cat.name,
      { code: cat.code, defaultAmount: cat.defaultAmount },
      'success'
    );
    persistAll({ nonRentalCategories: updated });
    pushToGas('addNonRentalCategory', cat);
    pushMasterBackupToGas('nonRentalCategories', updated);
    showToast(`Kategori pemasukan non-sewa "${cat.name}" berhasil ditambahkan!`);
  };

  const handleUpdateNonRentalCategory = (cat: NonRentalIncomeCategory) => {
    const updated = nonRentalCategories.map(c => (c.id === cat.id ? cat : c));
    setNonRentalCategories(updated);
    saveStoredNonRentalCategories(updated);
    createActivityLog(
      'master_data',
      'update',
      'Ubah Master Non-Sewa',
      `Pembaruan master kategori non-sewa [${cat.code}] ${cat.name}.`,
      cat.id,
      cat.name,
      undefined,
      'primary'
    );
    persistAll({ nonRentalCategories: updated });
    pushToGas('updateNonRentalCategory', cat);
    pushMasterBackupToGas('nonRentalCategories', updated);
    showToast(`Kategori "${cat.name}" berhasil diperbarui!`);
  };

  const handleDeleteNonRentalCategory = (id: string) => {
    const target = nonRentalCategories.find(c => c.id === id);
    const updated = nonRentalCategories.filter(c => c.id !== id);
    setNonRentalCategories(updated);
    saveStoredNonRentalCategories(updated);
    createActivityLog(
      'master_data',
      'delete',
      'Hapus Master Non-Sewa',
      `Penghapusan master kategori non-sewa ${target?.name || id}.`,
      id,
      target?.name || id,
      undefined,
      'danger'
    );
    persistAll({ nonRentalCategories: updated });
    pushToGas('deleteNonRentalCategory', { id });
    pushMasterBackupToGas('nonRentalCategories', updated);
    showToast('Kategori pemasukan non-sewa berhasil dihapus.', 'info');
  };

  // --- Handlers: Payment Methods (Master Data) ---
  const handleAddPaymentMethod = (pm: PaymentMethod) => {
    const updated = [pm, ...paymentMethods];
    setPaymentMethods(updated);
    saveStoredPaymentMethods(updated);
    createActivityLog(
      'master_data',
      'create',
      'Tambah Master Metode Pembayaran',
      `Penambahan master metode pembayaran [${pm.code}] ${pm.name} (${pm.category.toUpperCase()}).`,
      pm.id,
      pm.name,
      { code: pm.code, category: pm.category, defaultAccount: pm.defaultAccountName },
      'success'
    );
    persistAll({ paymentMethods: updated });
    pushToGas('addPaymentMethod', pm);
    pushMasterBackupToGas('paymentMethods', updated);
    showToast(`Metode pembayaran "${pm.name}" berhasil ditambahkan!`);
  };

  const handleUpdatePaymentMethod = (pm: PaymentMethod) => {
    const updated = paymentMethods.map(m => (m.id === pm.id ? pm : m));
    setPaymentMethods(updated);
    saveStoredPaymentMethods(updated);
    createActivityLog(
      'master_data',
      'update',
      'Ubah Master Metode Pembayaran',
      `Pembaruan master metode pembayaran [${pm.code}] ${pm.name} (Status: ${pm.isActive ? 'Aktif' : 'Non-Aktif'}).`,
      pm.id,
      pm.name,
      undefined,
      'primary'
    );
    persistAll({ paymentMethods: updated });
    pushToGas('updatePaymentMethod', pm);
    pushMasterBackupToGas('paymentMethods', updated);
    showToast(`Metode pembayaran "${pm.name}" berhasil diperbarui!`);
  };

  const handleDeletePaymentMethod = (id: string) => {
    const target = paymentMethods.find(m => m.id === id);
    const updated = paymentMethods.filter(m => m.id !== id);
    setPaymentMethods(updated);
    saveStoredPaymentMethods(updated);
    createActivityLog(
      'master_data',
      'delete',
      'Hapus Master Metode Pembayaran',
      `Penghapusan master metode pembayaran ${target?.name || id}.`,
      id,
      target?.name || id,
      undefined,
      'danger'
    );
    persistAll({ paymentMethods: updated });
    pushToGas('deletePaymentMethod', { id });
    pushMasterBackupToGas('paymentMethods', updated);
    showToast('Master metode pembayaran berhasil dihapus.', 'info');
  };

  // --- Handlers: Service & Maintenance Types (Master Data) ---
  const handleAddServiceType = (st: ServiceTypeReference) => {
    const updated = [st, ...serviceTypes];
    setServiceTypes(updated);
    saveStoredServiceTypes(updated);
    createActivityLog(
      'master_data',
      'create',
      'Tambah Master Jenis Servis',
      `Penambahan master referensi jenis servis [${st.code}] ${st.name} (Interval: ${st.defaultIntervalKm} KM / ${st.defaultIntervalDays} Hari).`,
      st.id,
      st.name,
      { code: st.code, category: st.category, defaultIntervalKm: st.defaultIntervalKm, estimatedCost: st.estimatedCost },
      'success'
    );
    persistAll({ serviceTypes: updated });
    pushToGas('addServiceType', st);
    pushMasterBackupToGas('serviceTypes', updated);
    showToast(`Master servis "${st.name}" berhasil ditambahkan!`);
  };

  const handleUpdateServiceType = (st: ServiceTypeReference) => {
    const updated = serviceTypes.map(s => (s.id === st.id ? st : s));
    setServiceTypes(updated);
    saveStoredServiceTypes(updated);
    createActivityLog(
      'master_data',
      'update',
      'Ubah Master Jenis Servis',
      `Pembaruan master referensi servis [${st.code}] ${st.name}.`,
      st.id,
      st.name,
      undefined,
      'primary'
    );
    persistAll({ serviceTypes: updated });
    pushToGas('updateServiceType', st);
    pushMasterBackupToGas('serviceTypes', updated);
    showToast(`Master servis "${st.name}" berhasil diperbarui!`);
  };

  const handleDeleteServiceType = (id: string) => {
    const target = serviceTypes.find(s => s.id === id);
    const updated = serviceTypes.filter(s => s.id !== id);
    setServiceTypes(updated);
    saveStoredServiceTypes(updated);
    createActivityLog(
      'master_data',
      'delete',
      'Hapus Master Jenis Servis',
      `Penghapusan master referensi jenis servis ${target?.name || id}.`,
      id,
      target?.name || id,
      undefined,
      'danger'
    );
    persistAll({ serviceTypes: updated });
    pushToGas('deleteServiceType', { id });
    pushMasterBackupToGas('serviceTypes', updated);
    showToast('Master jenis servis berhasil dihapus.', 'info');
  };

  // --- Handlers: Driver License SIM Classes (Master Data) ---
  const handleAddSimClass = (sc: SimClassReference) => {
    const updated = [sc, ...simClasses];
    setSimClasses(updated);
    saveStoredSimClasses(updated);
    createActivityLog(
      'master_data',
      'create',
      'Tambah Master Golongan SIM',
      `Penambahan master golongan SIM [${sc.code}] ${sc.name} (${sc.vehicleClassification}).`,
      sc.id,
      sc.name,
      { code: sc.code, minAge: sc.minAge, vehicleClassification: sc.vehicleClassification, validityYears: sc.validityYears },
      'success'
    );
    persistAll({ simClasses: updated });
    pushToGas('addSimClass', sc);
    pushMasterBackupToGas('simClasses', updated);
    showToast(`Golongan SIM "${sc.name}" berhasil ditambahkan!`);
  };

  const handleUpdateSimClass = (sc: SimClassReference) => {
    const updated = simClasses.map(s => (s.id === sc.id ? sc : s));
    setSimClasses(updated);
    saveStoredSimClasses(updated);
    createActivityLog(
      'master_data',
      'update',
      'Ubah Master Golongan SIM',
      `Pembaruan master golongan SIM [${sc.code}] ${sc.name}.`,
      sc.id,
      sc.name,
      undefined,
      'primary'
    );
    persistAll({ simClasses: updated });
    pushToGas('updateSimClass', sc);
    pushMasterBackupToGas('simClasses', updated);
    showToast(`Golongan SIM "${sc.name}" berhasil diperbarui!`);
  };

  const handleDeleteSimClass = (id: string) => {
    const target = simClasses.find(s => s.id === id);
    const updated = simClasses.filter(s => s.id !== id);
    setSimClasses(updated);
    saveStoredSimClasses(updated);
    createActivityLog(
      'master_data',
      'delete',
      'Hapus Master Golongan SIM',
      `Penghapusan master golongan SIM ${target?.name || id}.`,
      id,
      target?.name || id,
      undefined,
      'danger'
    );
    persistAll({ simClasses: updated });
    pushToGas('deleteSimClass', { id });
    pushMasterBackupToGas('simClasses', updated);
    showToast('Master golongan SIM berhasil dihapus.', 'info');
  };

  // --- Handlers: Master Supplier Peralatan ---
  const handleAddSupplier = (sup: EquipmentSupplier) => {
    const updated = [sup, ...suppliers];
    setSuppliers(updated);
    saveStoredEquipmentSuppliers(updated);
    createActivityLog(
      'master_data',
      'create',
      'Tambah Master Supplier Peralatan',
      `Penambahan supplier [${sup.code}] ${sup.name} (${sup.category}). Kontak: ${sup.contactPerson} (${sup.phone}).`,
      sup.id,
      sup.name,
      { code: sup.code, category: sup.category, phone: sup.phone },
      'success'
    );
    persistAll({ suppliers: updated });
    pushToGas('addSupplier', sup);
    pushMasterBackupToGas('suppliers', updated);
    showToast(`Supplier "${sup.name}" berhasil didaftarkan!`);
  };

  const handleUpdateSupplier = (sup: EquipmentSupplier) => {
    const updated = suppliers.map(s => (s.id === sup.id ? sup : s));
    setSuppliers(updated);
    saveStoredEquipmentSuppliers(updated);
    createActivityLog(
      'master_data',
      'update',
      'Ubah Master Supplier Peralatan',
      `Pembaruan data supplier [${sup.code}] ${sup.name}.`,
      sup.id,
      sup.name,
      undefined,
      'primary'
    );
    persistAll({ suppliers: updated });
    pushToGas('updateSupplier', sup);
    pushMasterBackupToGas('suppliers', updated);
    showToast(`Data supplier "${sup.name}" berhasil diperbarui!`);
  };

  const handleDeleteSupplier = (id: string) => {
    const target = suppliers.find(s => s.id === id);
    const updated = suppliers.filter(s => s.id !== id);
    setSuppliers(updated);
    saveStoredEquipmentSuppliers(updated);
    createActivityLog(
      'master_data',
      'delete',
      'Hapus Master Supplier',
      `Penghapusan supplier ${target?.name || id}.`,
      id,
      target?.name || id,
      undefined,
      'danger'
    );
    persistAll({ suppliers: updated });
    pushToGas('deleteSupplier', { id });
    pushMasterBackupToGas('suppliers', updated);
    showToast('Supplier berhasil dihapus.', 'info');
  };

  // --- Handlers: Master Jenis Pengeluaran ---
  const handleAddExpenseCategory = (cat: ExpenseCategoryReference) => {
    const updated = [cat, ...expenseCategories];
    setExpenseCategories(updated);
    saveStoredExpenseCategories(updated);
    createActivityLog(
      'master_data',
      'create',
      'Tambah Master Jenis Pengeluaran',
      `Penambahan jenis pengeluaran [${cat.code}] ${cat.name} (${cat.group}).`,
      cat.id,
      cat.name,
      { code: cat.code, group: cat.group },
      'success'
    );
    persistAll({ expenseCategories: updated });
    pushToGas('addExpenseCategory', cat);
    pushMasterBackupToGas('expenseCategories', updated);
    showToast(`Jenis pengeluaran "${cat.name}" berhasil ditambahkan!`);
  };

  const handleUpdateExpenseCategory = (cat: ExpenseCategoryReference) => {
    const updated = expenseCategories.map(c => (c.id === cat.id ? cat : c));
    setExpenseCategories(updated);
    saveStoredExpenseCategories(updated);
    createActivityLog(
      'master_data',
      'update',
      'Ubah Master Jenis Pengeluaran',
      `Pembaruan jenis pengeluaran [${cat.code}] ${cat.name}.`,
      cat.id,
      cat.name,
      undefined,
      'primary'
    );
    persistAll({ expenseCategories: updated });
    pushToGas('updateExpenseCategory', cat);
    pushMasterBackupToGas('expenseCategories', updated);
    showToast(`Jenis pengeluaran "${cat.name}" berhasil diperbarui!`);
  };

  const handleDeleteExpenseCategory = (id: string) => {
    const target = expenseCategories.find(c => c.id === id);
    const updated = expenseCategories.filter(c => c.id !== id);
    setExpenseCategories(updated);
    saveStoredExpenseCategories(updated);
    createActivityLog(
      'master_data',
      'delete',
      'Hapus Master Jenis Pengeluaran',
      `Penghapusan jenis pengeluaran ${target?.name || id}.`,
      id,
      target?.name || id,
      undefined,
      'danger'
    );
    persistAll({ expenseCategories: updated });
    pushToGas('deleteExpenseCategory', { id });
    pushMasterBackupToGas('expenseCategories', updated);
    showToast('Jenis pengeluaran berhasil dihapus.', 'info');
  };

  // --- Handlers: Master Karyawan Administrasi ---
  const handleAddAdminStaff = (staff: AdminStaff) => {
    const updated = [staff, ...adminStaff];
    setAdminStaff(updated);
    saveStoredAdminStaff(updated);
    createActivityLog(
      'master_data',
      'create',
      'Tambah Master Karyawan Administrasi',
      `Penambahan karyawan administrasi [${staff.nikOrNip}] ${staff.name} (${staff.jobTitle} - ${staff.department}).`,
      staff.id,
      staff.name,
      { nip: staff.nikOrNip, title: staff.jobTitle, dept: staff.department },
      'success'
    );
    persistAll({ adminStaff: updated });
    pushToGas('addAdminStaff', staff);
    pushMasterBackupToGas('adminStaff', updated);
    showToast(`Karyawan administrasi "${staff.name}" berhasil didaftarkan!`);
  };

  const handleUpdateAdminStaff = (staff: AdminStaff) => {
    const updated = adminStaff.map(s => (s.id === staff.id ? staff : s));
    setAdminStaff(updated);
    saveStoredAdminStaff(updated);
    createActivityLog(
      'master_data',
      'update',
      'Ubah Data Karyawan Administrasi',
      `Pembaruan data karyawan [${staff.nikOrNip}] ${staff.name}.`,
      staff.id,
      staff.name,
      undefined,
      'primary'
    );
    persistAll({ adminStaff: updated });
    pushToGas('updateAdminStaff', staff);
    pushMasterBackupToGas('adminStaff', updated);
    showToast(`Data karyawan "${staff.name}" berhasil diperbarui!`);
  };

  const handleDeleteAdminStaff = (id: string) => {
    const target = adminStaff.find(s => s.id === id);
    const updated = adminStaff.filter(s => s.id !== id);
    setAdminStaff(updated);
    saveStoredAdminStaff(updated);
    createActivityLog(
      'master_data',
      'delete',
      'Hapus Master Karyawan Administrasi',
      `Penghapusan staf administrasi ${target?.name || id}.`,
      id,
      target?.name || id,
      undefined,
      'danger'
    );
    persistAll({ adminStaff: updated });
    pushToGas('deleteAdminStaff', { id });
    pushMasterBackupToGas('adminStaff', updated);
    showToast('Karyawan administrasi berhasil dihapus.', 'info');
  };

  // --- Handlers: Riwayat & Top-Up Deposit Perusahaan ---
  const handleTopUpDepositRecord = (rec: DepositTopUpRecord) => {
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const safeAccounts = asArray<FinancialAccount>(accounts);

    const resolved = resolveCentralCompanyAccountAndDeposit({
      accountId: rec.bankAccountId,
      accountName: rec.bankAccountName,
      companyId: rec.companyId,
      companyName: rec.companyName,
      safeAccounts,
      safeDeposits
    });

    const targetAccountId = resolved.matchedAccount?.id || rec.bankAccountId;
    const targetAccountName = resolved.resolvedAccountName;

    const enrichedRec: DepositTopUpRecord = {
      ...rec,
      bankAccountId: targetAccountId || rec.bankAccountId,
      bankAccountName: targetAccountName
    };
    const updatedTopUps = [enrichedRec, ...depositTopUps];
    setDepositTopUps(updatedTopUps);
    saveStoredDepositTopUpHistory(updatedTopUps);

    // Update Company Deposit balance
    let updatedCompanyObj: CompanyDeposit | undefined;
    const updatedCompanies = safeDeposits.map(c => {
      if (c.id === rec.companyId || (rec.companyName && c.companyName.toLowerCase() === rec.companyName.toLowerCase())) {
        const newBal = (Number(c.currentBalance) || 0) + rec.amount;
        const nextComp: CompanyDeposit = {
          ...c,
          currentBalance: newBal,
          totalTopUp: (Number(c.totalTopUp) || 0) + rec.amount,
          lastTopUpDate: rec.date,
          status:
            newBal <= 0
              ? 'depleted'
              : newBal <= (c.minimumBalanceWarning || 0)
              ? 'warning'
              : 'active'
        };
        updatedCompanyObj = nextComp;
        return nextComp;
      }
      return c;
    });
    setCompanyDeposits(updatedCompanies);
    saveStoredCompanyDeposits(updatedCompanies);

    // Update Rekening Perusahaan balance
    let updatedAccounts = safeAccounts;
    let updatedAccountObj: FinancialAccount | undefined;
    if (targetAccountId) {
      updatedAccounts = safeAccounts.map(a => {
        if (a.id === targetAccountId) {
          const nextAcc = { ...a, currentBalance: (Number(a.currentBalance) || 0) + rec.amount };
          updatedAccountObj = nextAcc;
          return nextAcc;
        }
        return a;
      });
      setAccounts(updatedAccounts);
    }

    // Create centralized income transaction in Buku Kas Operasional (finances)
    const linkedFinance: OperationalFinance = {
      id: `FIN-TOPUP-${enrichedRec.id}`,
      date: enrichedRec.date,
      vehicleId: 'POOL-GENERAL',
      nopol: 'KAS REKENING PERUSAHAAN',
      driverName: updatedCompanyObj?.picName || 'PIC Rekanan',
      category: 'Top-Up Saldo Deposit Rekanan',
      type: 'income',
      incomeSourceType: 'deposit_topup',
      companyId: updatedCompanyObj?.id || rec.companyId,
      companyName: updatedCompanyObj?.companyName || rec.companyName,
      customerOrPayer: updatedCompanyObj?.companyName || rec.companyName,
      amount: rec.amount,
      tripCode: enrichedRec.transferProofNumber || enrichedRec.id,
      description: `${rec.notes || `Top-up saldo deposit operasional ${rec.companyName}`} (No. Bukti: ${rec.transferProofNumber} • Rekening: ${targetAccountName})`,
      paymentMethod: rec.paymentMethod || 'Transfer Rekening Perusahaan',
      status: 'approved',
      receiptNumber: rec.transferProofNumber,
      accountId: targetAccountId,
      accountName: targetAccountName,
      receiptProofUrl: rec.receiptProofUrl,
      isReceiptVerified: true
    };
    const updatedFinances = [linkedFinance, ...asArray<OperationalFinance>(finances).filter(f => f.id !== linkedFinance.id)];
    setFinances(updatedFinances);

    createActivityLog(
      'finance',
      'pay',
      'Penerimaan Top-Up Deposit Masuk ke Rekening Perusahaan',
      `Penerimaan deposit dana masuk dari ${rec.companyName} sebesar ${formatRupiah(rec.amount)} masuk ke Rekening Perusahaan ${targetAccountName} (No. Bukti Transfer: ${rec.transferProofNumber}).`,
      enrichedRec.id,
      rec.companyName,
      { amount: rec.amount, proofNumber: rec.transferProofNumber, bank: targetAccountName },
      'success'
    );

    persistAll({
      accounts: updatedAccounts,
      companyDeposits: updatedCompanies,
      depositTopUps: updatedTopUps,
      finances: updatedFinances
    });
    pushToGas('addDepositTopUp', enrichedRec);
    pushToGas('addFinance', linkedFinance);
    pushMasterBackupToGas('depositTopUps', updatedTopUps);
    if (updatedCompanyObj) pushToGas('updateCompanyDeposit', updatedCompanyObj);
    if (updatedAccountObj) pushToGas('updateAccount', updatedAccountObj);
    showToast(`Top-up deposit ${rec.companyName} (${formatRupiah(rec.amount)}) masuk ke ${targetAccountName} & tersinkron ke Spreadsheet!`);
  };

  // --- Handlers: Pengajuan Deposit Masing-Masing Perusahaan ---
  const handleAddDepositRequest = (req: CompanyDepositRequest) => {
    const updated = [req, ...depositRequests];
    setDepositRequests(updated);
    saveStoredDepositRequests(updated);
    createActivityLog(
      'finance',
      'create',
      'Pengajuan Deposit Rekanan',
      `Pengajuan penambahan deposit baru ${req.requestNumber} oleh ${req.companyName} (${formatRupiah(req.amount)}). Keperluan: ${req.purpose}.`,
      req.id,
      req.companyName,
      { amount: req.amount, applicant: req.applicantName, urgency: req.urgencyLevel },
      'primary'
    );
    persistAll({ depositRequests: updated });
    pushToGas('addDepositRequest', req);
    pushMasterBackupToGas('depositRequests', updated);
    showToast(`Pengajuan deposit ${req.requestNumber} (${formatRupiah(req.amount)}) berhasil diajukan!`);
  };

  const handleUpdateDepositRequest = (req: CompanyDepositRequest) => {
    const updated = depositRequests.map(r => (r.id === req.id ? req : r));
    setDepositRequests(updated);
    saveStoredDepositRequests(updated);
    createActivityLog(
      'finance',
      'update',
      'Ubah Pengajuan Deposit',
      `Pembaruan data berkas pengajuan deposit ${req.requestNumber} (${req.companyName}).`,
      req.id,
      req.companyName,
      undefined,
      'info'
    );
    persistAll({ depositRequests: updated });
    pushToGas('updateDepositRequest', req);
    pushMasterBackupToGas('depositRequests', updated);
    showToast(`Data pengajuan deposit ${req.requestNumber} diperbarui!`);
  };

  const handleDeleteDepositRequest = (id: string) => {
    const target = depositRequests.find(r => r.id === id);
    const updated = depositRequests.filter(r => r.id !== id);
    setDepositRequests(updated);
    saveStoredDepositRequests(updated);
    createActivityLog(
      'finance',
      'delete',
      'Hapus Pengajuan Deposit',
      `Penghapusan berkas pengajuan deposit ${target?.requestNumber || id} (${target?.companyName || '-'}).`,
      id,
      target?.companyName || id,
      undefined,
      'danger'
    );
    persistAll({ depositRequests: updated });
    pushToGas('deleteDepositRequest', { id });
    pushMasterBackupToGas('depositRequests', updated);
    showToast('Berkas pengajuan deposit telah dihapus.', 'info');
  };

  const handleApproveDepositRequest = (id: string, approverName: string) => {
    const target = depositRequests.find(r => r.id === id);
    if (!target) return;
    let updatedReqObj: CompanyDepositRequest | undefined;
    const updated = depositRequests.map(r => {
      if (r.id === id) {
        const nextReq = {
          ...r,
          status: 'approved' as const,
          approvedBy: approverName,
          approvedAt: new Date().toLocaleString('id-ID')
        };
        updatedReqObj = nextReq;
        return nextReq;
      }
      return r;
    });
    setDepositRequests(updated);
    saveStoredDepositRequests(updated);
    createActivityLog(
      'finance',
      'status_change',
      'Setujui Pengajuan Deposit',
      `Pengajuan deposit ${target.requestNumber} (${target.companyName}) sebesar ${formatRupiah(target.amount)} disetujui oleh ${approverName}.`,
      target.id,
      target.companyName,
      { status: 'approved', approvedBy: approverName },
      'success'
    );
    persistAll({ depositRequests: updated });
    if (updatedReqObj) pushToGas('updateDepositRequest', updatedReqObj);
    pushMasterBackupToGas('depositRequests', updated);
    showToast(`Pengajuan ${target.requestNumber} (${formatRupiah(target.amount)}) telah disetujui!`);
  };

  const handleCompleteDepositRequest = (
    req: CompanyDepositRequest,
    transferProofNumber: string,
    paymentMethod: string,
    receiptProofUrl?: string
  ) => {
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const safeAccounts = asArray<FinancialAccount>(accounts);

    // 1. Mark request as completed
    let completedReqObj: CompanyDepositRequest | undefined;
    const updatedRequests = depositRequests.map(r => {
      if (r.id === req.id) {
        const nextReq = {
          ...r,
          status: 'completed' as const,
          completedAt: new Date().toLocaleString('id-ID')
        };
        completedReqObj = nextReq;
        return nextReq;
      }
      return r;
    });
    setDepositRequests(updatedRequests);
    saveStoredDepositRequests(updatedRequests);

    // 2. Centrally resolve Rekening Perusahaan & Deposit Perusahaan
    const resolved = resolveCentralCompanyAccountAndDeposit({
      accountId: req.targetAccountId,
      companyId: req.companyId,
      companyName: req.companyName,
      safeAccounts,
      safeDeposits
    });
    const acc = resolved.matchedAccount || safeAccounts[0];
    const targetAccName = resolved.resolvedAccountName;
    const today = new Date().toISOString().slice(0, 10);
    const proofNum = transferProofNumber || 'TRF-' + Date.now().toString().slice(-4);

    const topUpRecord: DepositTopUpRecord = {
      id: 'TOP-REQ-' + Date.now().toString().slice(-6),
      companyId: req.companyId,
      companyName: req.companyName,
      date: today,
      amount: req.amount,
      transferProofNumber: proofNum,
      bankAccountId: acc?.id || '',
      bankAccountName: targetAccName,
      paymentMethod: paymentMethod || 'Transfer Rekening Perusahaan',
      receiptProofUrl: receiptProofUrl || req.attachmentUrl,
      notes: `Realisasi pengajuan deposit ${req.requestNumber} - ${req.purpose}`,
      createdAt: today
    };
    const updatedTopUps = [topUpRecord, ...depositTopUps];
    setDepositTopUps(updatedTopUps);
    saveStoredDepositTopUpHistory(updatedTopUps);

    // 3. Credit Company Deposit balance
    let updatedCompanyObj: CompanyDeposit | undefined;
    const updatedCompanies = safeDeposits.map(c => {
      if (c.id === req.companyId || (req.companyName && c.companyName.toLowerCase() === req.companyName.toLowerCase())) {
        const newBal = (Number(c.currentBalance) || 0) + req.amount;
        const nextComp: CompanyDeposit = {
          ...c,
          currentBalance: newBal,
          totalTopUp: (Number(c.totalTopUp) || 0) + req.amount,
          lastTopUpDate: today,
          status:
            newBal <= 0
              ? 'depleted'
              : newBal <= (c.minimumBalanceWarning || 0)
              ? 'warning'
              : 'active'
        };
        updatedCompanyObj = nextComp;
        return nextComp;
      }
      return c;
    });
    setCompanyDeposits(updatedCompanies);
    saveStoredCompanyDeposits(updatedCompanies);

    // 4. Credit Rekening Perusahaan balance
    let updatedAccounts = safeAccounts;
    let updatedAccountObj: FinancialAccount | undefined;
    if (acc) {
      updatedAccounts = safeAccounts.map(a => {
        if (a.id === acc.id) {
          const nextAcc = { ...a, currentBalance: (Number(a.currentBalance) || 0) + req.amount };
          updatedAccountObj = nextAcc;
          return nextAcc;
        }
        return a;
      });
      setAccounts(updatedAccounts);
    }

    // 5. Record centralized income transaction in Buku Kas Operasional (finances)
    const linkedFinance: OperationalFinance = {
      id: `FIN-REQDEP-${req.id}`,
      date: today,
      vehicleId: 'POOL-GENERAL',
      nopol: 'KAS REKENING PERUSAHAAN',
      driverName: req.applicantName || 'PIC Rekanan',
      category: 'Top-Up Saldo Deposit Rekanan',
      type: 'income',
      incomeSourceType: 'deposit_topup',
      companyId: req.companyId,
      companyName: req.companyName,
      customerOrPayer: req.companyName,
      amount: req.amount,
      tripCode: req.requestNumber,
      description: `Realisasi Pengajuan Deposit ${req.requestNumber} (${req.companyName}) - ${req.purpose} (Masuk ke Rekening: ${targetAccName})`,
      paymentMethod: paymentMethod || 'Transfer Rekening Perusahaan',
      status: 'approved',
      receiptNumber: proofNum,
      accountId: acc?.id,
      accountName: targetAccName,
      receiptProofUrl: receiptProofUrl || req.attachmentUrl,
      isReceiptVerified: true
    };
    const updatedFinances = [linkedFinance, ...asArray<OperationalFinance>(finances).filter(f => f.id !== linkedFinance.id)];
    setFinances(updatedFinances);

    createActivityLog(
      'finance',
      'pay',
      'Realisasi Pengajuan Deposit Masuk ke Rekening Perusahaan',
      `Realisasi transfer dana pengajuan ${req.requestNumber} dari ${req.companyName} sebesar ${formatRupiah(req.amount)} telah masuk ke Rekening Perusahaan ${targetAccName} dan menambah saldo deposit.`,
      req.id,
      req.companyName,
      { amount: req.amount, proofNumber: proofNum, account: targetAccName },
      'success'
    );

    persistAll({
      accounts: updatedAccounts,
      companyDeposits: updatedCompanies,
      depositTopUps: updatedTopUps,
      depositRequests: updatedRequests,
      finances: updatedFinances
    });
    if (completedReqObj) pushToGas('updateDepositRequest', completedReqObj);
    pushToGas('addDepositTopUp', topUpRecord);
    pushToGas('addFinance', linkedFinance);
    if (updatedCompanyObj) pushToGas('updateCompanyDeposit', updatedCompanyObj);
    if (updatedAccountObj) pushToGas('updateAccount', updatedAccountObj);
    pushMasterBackupToGas('depositRequests', updatedRequests);
    pushMasterBackupToGas('depositTopUps', updatedTopUps);
    showToast(`Pengajuan ${req.requestNumber} berhasil direalisasikan ke ${targetAccName}! Saldo deposit ${req.companyName} bertambah ${formatRupiah(req.amount)}.`);
  };

  const handleRejectDepositRequest = (id: string, reason: string) => {
    const target = depositRequests.find(r => r.id === id);
    if (!target) return;
    let rejectedReqObj: CompanyDepositRequest | undefined;
    const updated = depositRequests.map(r => {
      if (r.id === id) {
        const nextReq = {
          ...r,
          status: 'rejected' as const,
          rejectionReason: reason
        };
        rejectedReqObj = nextReq;
        return nextReq;
      }
      return r;
    });
    setDepositRequests(updated);
    saveStoredDepositRequests(updated);
    createActivityLog(
      'finance',
      'status_change',
      'Tolak Pengajuan Deposit',
      `Penolakan pengajuan deposit ${target.requestNumber} (${target.companyName}). Alasan: ${reason}`,
      target.id,
      target.companyName,
      { status: 'rejected', reason },
      'warning'
    );
    persistAll({ depositRequests: updated });
    if (rejectedReqObj) pushToGas('updateDepositRequest', rejectedReqObj);
    pushMasterBackupToGas('depositRequests', updated);
    showToast(`Pengajuan deposit ${target.requestNumber} ditolak.`, 'info');
  };

  const handleSaveNotificationConfig = (cfg: NotificationConfig) => {
    setNotifConfig(cfg);
    createActivityLog(
      'system',
      'update',
      'Ubah Konfigurasi Notifikasi',
      'Pembaruan ambang batas peringatan jatuh tempo pajak, servis berkala, dan email alert.',
      undefined,
      'Konfigurasi Notifikasi',
      undefined,
      'info'
    );
    persistAll({ notifConfig: cfg });
    pushToGas('saveNotifConfig', cfg);
    showToast('Pengaturan notifikasi operasional berhasil diperbarui!');
  };

  // --- Handlers: Timesheet ---
  const handleAddTimesheet = (ts: DriverTimesheet) => {
    const updatedTs = [ts, ...timesheets];
    setTimesheets(updatedTs);

    // Update vehicle odometer if higher
    const updatedVehicles = vehicles.map(v => {
      if ((v.id === ts.vehicleId || v.nopol === ts.nopol) && ts.endKm > v.currentOdometer) {
        return { ...v, currentOdometer: ts.endKm };
      }
      return v;
    });
    setVehicles(updatedVehicles);

    createActivityLog(
      'timesheet',
      'create',
      'Catat Time Sheet Supir',
      `Ritase supir ${ts.driverName} (${ts.nopol}) rute ${ts.originLocation} -> ${ts.destinationLocation} (${ts.totalDistanceKm} KM, Muatan: ${ts.cargoTonnageTon} Ton).`,
      ts.id,
      ts.nopol,
      { driver: ts.driverName, rute: `${ts.originLocation} -> ${ts.destinationLocation}`, jarakKm: ts.totalDistanceKm, tonase: ts.cargoTonnageTon },
      'success'
    );

    persistAll({ vehicles: updatedVehicles, timesheets: updatedTs });
    pushToGas('addTimesheet', ts);
    showToast(`Timesheet driver ${ts.driverName} (${ts.tripCount} Rit, ${ts.totalDistanceKm} KM) tersimpan!`);
  };

  const handleUpdateTimesheet = (ts: DriverTimesheet) => {
    if (!ts?.id) return;
    const targetId = String(ts.id).trim();
    const updated = timesheets.map(t => (String(t.id).trim() === targetId ? ts : t));
    setTimesheets(updated);
    createActivityLog(
      'timesheet',
      'update',
      'Ubah Time Sheet Supir',
      `Pembaruan catatan ritase pengemudi ${ts.driverName} (${ts.nopol}).`,
      ts.id,
      ts.nopol,
      undefined,
      'primary'
    );
    persistAll({ timesheets: updated });
    pushToGas('updateTimesheet', ts);
    showToast(`Timesheet supir ${ts.driverName} berhasil diperbarui!`);
  };

  const handleDeleteTimesheet = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const target = timesheets.find(t => String(t.id).trim() === targetId);
    const updated = timesheets.filter(t => String(t.id).trim() !== targetId);
    setTimesheets(updated);
    createActivityLog(
      'timesheet',
      'delete',
      'Hapus Time Sheet',
      `Penghapusan log ritase supir ${target?.driverName || ''} (${target?.nopol || targetId}).`,
      targetId,
      target?.nopol || targetId,
      undefined,
      'danger'
    );
    persistAll({ timesheets: updated });
    pushToGas('deleteTimesheet', { id: targetId });
    showToast(`Timesheet ${target?.nopol || targetId} dihapus`, 'info');
  };

  // --- Handlers: Trip Sheet (Surat Jalan & Perjalanan) ---
  const handleAddTripSheet = (ts: TripSheet) => {
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);

    // Update vehicle odometer if end or start km is higher
    let updatedVehicles = vehicles;
    const targetKm = ts.endOdometer || ts.startOdometer;
    if (targetKm) {
      updatedVehicles = vehicles.map(v => {
        if ((v.id === ts.vehicleId || v.nopol === ts.nopol) && targetKm > v.currentOdometer) {
          return { ...v, currentOdometer: targetKm };
        }
        return v;
      });
      setVehicles(updatedVehicles);
    }

    // Centrally resolve Rekening Perusahaan & Deposit Perusahaan
    const veh = vehicles.find(v => v.id === ts.vehicleId || v.nopol === ts.nopol);
    const resolved = resolveCentralCompanyAccountAndDeposit({
      accountId: ts.pocketAccountId,
      accountName: ts.pocketAccountName,
      companyId: ts.companyId,
      companyName: ts.companyName || ts.ownerCompany || ts.clientCompany,
      ownerCompany: veh?.ownerCompany,
      safeAccounts,
      safeDeposits
    });

    const realDispatcher =
      ts.dispatcherName && ts.dispatcherName.trim()
        ? ts.dispatcherName
        : getCurrentLoggedInCashier(userRole);

    const enrichedTripSheet: TripSheet = {
      ...ts,
      dispatcherName: realDispatcher,
      companyId: resolved.resolvedCompanyId || ts.companyId,
      companyName: resolved.resolvedCompanyName || ts.companyName,
      pocketAccountId: resolved.resolvedAccountId || ts.pocketAccountId,
      pocketAccountName: resolved.resolvedAccountName
    };
    const updatedTripSheets = [enrichedTripSheet, ...tripSheets];
    setTripSheets(updatedTripSheets);
    saveStoredTripSheets(updatedTripSheets);

    let updatedAccounts = safeAccounts;
    let updatedCompanyDeposits = safeDeposits;
    let changedAccount: FinancialAccount | undefined;
    let updatedDepObj: CompanyDeposit | undefined;

    if (ts.totalPocketDisbursed > 0 && ts.pocketSettlementStatus !== 'pending') {
      const applied = applyCentralCashFlowDelta({
        safeAccounts,
        safeDeposits,
        account: resolved.matchedAccount,
        deposit: resolved.matchedDeposit,
        amountDelta: -ts.totalPocketDisbursed,
        isUsageAdjustment: true
      });
      updatedAccounts = applied.updatedAccounts;
      updatedCompanyDeposits = applied.updatedDeposits;
      changedAccount = applied.changedAccount;
      updatedDepObj = applied.changedDeposit;
      setAccounts(updatedAccounts);
      setCompanyDeposits(updatedCompanyDeposits);
      saveStoredCompanyDeposits(updatedCompanyDeposits);
    }

    // Synchronize Uang Saku Driver to Buku Kas Operasional (finances) & Arus Kas Saku Driver (pocketFlows)
    let updatedFinances = asArray<OperationalFinance>(finances);
    let updatedPocketFlows = asArray<DriverPocketCashFlow>(pocketFlows);
    if (ts.totalPocketDisbursed > 0 && ts.pocketSettlementStatus !== 'pending') {
      const linkedFinance: OperationalFinance = {
        id: `FIN-TS-${ts.id}`,
        date: ts.departureDate,
        vehicleId: ts.vehicleId,
        nopol: ts.nopol,
        driverId: ts.driverId,
        driverNip: ts.driverNip,
        driverName: ts.driverName,
        handoverBy: realDispatcher,
        receivedBy: ts.driverName,
        category: 'Uang Jalan / Sangu Supir',
        type: 'expense',
        companyId: resolved.resolvedCompanyId,
        companyName: resolved.resolvedCompanyName,
        amount: ts.totalPocketDisbursed,
        tripCode: ts.tripNumber,
        description: `Pencairan Uang Saku & Biaya Trip Sheet (${ts.tripNumber} / ${ts.suratJalanNumber}) - Rute: ${ts.originLocation} -> ${ts.destinationLocation} [Rekening: ${resolved.resolvedAccountName}]`,
        paymentMethod: 'Rekening & Deposit Perusahaan',
        status: 'approved',
        receiptNumber: ts.suratJalanNumber || ts.tripNumber,
        receiptProofUrl: ts.tripProofUrl,
        accountId: resolved.resolvedAccountId,
        accountName: resolved.resolvedAccountName
      };
      updatedFinances = [linkedFinance, ...updatedFinances.filter(f => f.id !== linkedFinance.id)];
      setFinances(updatedFinances);
      pushToGas('addFinance', linkedFinance);

      const linkedPocket: DriverPocketCashFlow = {
        id: `PKT-TS-${ts.id}`,
        tripSheetId: ts.id,
        tripCode: ts.tripNumber,
        date: ts.departureDate,
        driverId: ts.driverId,
        driverNip: ts.driverNip,
        driverName: ts.driverName,
        driverPhone: ts.driverPhone,
        helperName: ts.helperName,
        disbursedBy: realDispatcher,
        receivedBy: ts.driverName,
        vehicleId: ts.vehicleId,
        nopol: ts.nopol,
        ownerCompany: resolved.resolvedCompanyName || ts.ownerCompany,
        originLocation: ts.originLocation,
        destinationLocation: ts.destinationLocation,
        driverAllowance: ts.driverPocketMoney || 0,
        helperAllowance: ts.helperPocketMoney || 0,
        fuelAllowance: ts.fuelBudget || 0,
        tollAllowance: ts.tollBudget || 0,
        loadingUnloadingCost: 0,
        parkingAndWeighCost: ts.otherTripBudget || 0,
        emergencyFund: 0,
        totalGiven: ts.totalPocketDisbursed,
        actualExpense: ts.actualTripExpense || ts.totalPocketDisbursed,
        remainingBalance: ts.pocketRemainingBalance ?? 0,
        status: ts.pocketSettlementStatus === 'settled' ? 'settled' : 'disbursed',
        accountId: resolved.resolvedAccountId || '',
        accountName: resolved.resolvedAccountName,
        sourceCompanyId: resolved.resolvedCompanyId,
        sourceCompanyName: resolved.resolvedCompanyName,
        sourceAccountType: resolved.matchedDeposit ? 'deposit' : 'bank_or_cash',
        paymentMethod: 'Rekening & Deposit Perusahaan',
        notes: ts.notes,
        receiptProofUrl: ts.tripProofUrl,
        createdAt: ts.createdAt || new Date().toISOString().slice(0, 10)
      };
      updatedPocketFlows = [linkedPocket, ...updatedPocketFlows.filter(p => p.id !== linkedPocket.id)];
      setPocketFlows(updatedPocketFlows);
      saveStoredPocketFlows(updatedPocketFlows);
      pushToGas('addPocketFlow', linkedPocket);
    }

    createActivityLog(
      'tripsheet',
      'create',
      'Terbitkan Trip Sheet & Surat Jalan',
      `Penerbitan ${ts.tripNumber} (${ts.suratJalanNumber}) unit ${ts.nopol} Supir: ${ts.driverName} Rute: ${ts.originLocation} -> ${ts.destinationLocation} (Uang Saku: ${formatRupiah(ts.totalPocketDisbursed)} - Rekening: ${resolved.resolvedAccountName}).`,
      ts.id,
      ts.tripNumber,
      {
        nopol: ts.nopol,
        driver: ts.driverName,
        origin: ts.originLocation,
        dest: ts.destinationLocation,
        pocketMoney: ts.totalPocketDisbursed,
        company: resolved.resolvedCompanyName,
        account: resolved.resolvedAccountName
      },
      'success'
    );

    persistAll({
      vehicles: updatedVehicles,
      tripSheets: updatedTripSheets,
      accounts: updatedAccounts,
      companyDeposits: updatedCompanyDeposits,
      finances: updatedFinances,
      pocketFlows: updatedPocketFlows
    });
    pushToGas('addTripSheet', enrichedTripSheet);
    if (updatedDepObj) pushToGas('updateCompanyDeposit', updatedDepObj);
    if (changedAccount) pushToGas('updateAccount', changedAccount);
    showToast(`Trip Sheet ${ts.tripNumber} (${ts.nopol}) diterbitkan! Rekening Perusahaan (${resolved.resolvedAccountName}) & Spreadsheet tersinkron.`);
  };

  const handleUpdateTripSheet = (ts: TripSheet) => {
    if (!ts?.id) return;
    const targetId = String(ts.id).trim();
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const oldTrip = tripSheets.find(item => String(item.id).trim() === targetId);

    let updatedVehicles = vehicles;
    const targetKm = ts.endOdometer || ts.startOdometer;
    if (targetKm) {
      updatedVehicles = vehicles.map(v => {
        if ((v.id === ts.vehicleId || v.nopol === ts.nopol) && targetKm > v.currentOdometer) {
          return { ...v, currentOdometer: targetKm };
        }
        return v;
      });
      setVehicles(updatedVehicles);
    }

    const veh = vehicles.find(v => v.id === ts.vehicleId || v.nopol === ts.nopol);
    const oldVeh = oldTrip ? vehicles.find(v => v.id === oldTrip.vehicleId || v.nopol === oldTrip.nopol) : undefined;

    // 1. Revert old Trip Sheet pocket deduction
    let workingAccounts = safeAccounts;
    let workingDeposits = safeDeposits;
    if (oldTrip && (oldTrip.totalPocketDisbursed || 0) > 0 && oldTrip.pocketSettlementStatus !== 'pending') {
      const oldResolved = resolveCentralCompanyAccountAndDeposit({
        accountId: oldTrip.pocketAccountId,
        accountName: oldTrip.pocketAccountName,
        companyId: oldTrip.companyId,
        companyName: oldTrip.companyName || oldTrip.ownerCompany || oldTrip.clientCompany,
        ownerCompany: oldVeh?.ownerCompany,
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits
      });
      const reverted = applyCentralCashFlowDelta({
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits,
        account: oldResolved.matchedAccount,
        deposit: oldResolved.matchedDeposit,
        amountDelta: oldTrip.totalPocketDisbursed || 0,
        isUsageAdjustment: true
      });
      workingAccounts = reverted.updatedAccounts;
      workingDeposits = reverted.updatedDeposits;
      if (reverted.changedAccount) pushToGas('updateAccount', reverted.changedAccount);
      if (reverted.changedDeposit) pushToGas('updateCompanyDeposit', reverted.changedDeposit);
    }

    // 2. Apply new Trip Sheet pocket deduction
    const newResolved = resolveCentralCompanyAccountAndDeposit({
      accountId: ts.pocketAccountId,
      accountName: ts.pocketAccountName,
      companyId: ts.companyId,
      companyName: ts.companyName || ts.ownerCompany || ts.clientCompany,
      ownerCompany: veh?.ownerCompany,
      safeAccounts: workingAccounts,
      safeDeposits: workingDeposits
    });

    if ((ts.totalPocketDisbursed || 0) > 0 && ts.pocketSettlementStatus !== 'pending') {
      const applied = applyCentralCashFlowDelta({
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits,
        account: newResolved.matchedAccount,
        deposit: newResolved.matchedDeposit,
        amountDelta: -(ts.totalPocketDisbursed || 0),
        isUsageAdjustment: true
      });
      workingAccounts = applied.updatedAccounts;
      workingDeposits = applied.updatedDeposits;
      if (applied.changedAccount) pushToGas('updateAccount', applied.changedAccount);
      if (applied.changedDeposit) pushToGas('updateCompanyDeposit', applied.changedDeposit);
    }

    setAccounts(workingAccounts);
    setCompanyDeposits(workingDeposits);
    saveStoredCompanyDeposits(workingDeposits);

    const realDispatcher =
      (ts.dispatcherName && ts.dispatcherName.trim()) ||
      (oldTrip?.dispatcherName && oldTrip.dispatcherName.trim()) ||
      getCurrentLoggedInCashier(userRole);

    const enrichedTripSheet: TripSheet = {
      ...ts,
      dispatcherName: realDispatcher,
      companyId: newResolved.resolvedCompanyId || ts.companyId,
      companyName: newResolved.resolvedCompanyName || ts.companyName,
      pocketAccountId: newResolved.resolvedAccountId || ts.pocketAccountId,
      pocketAccountName: newResolved.resolvedAccountName
    };
    const updated = tripSheets.map(item => (String(item.id).trim() === targetId ? enrichedTripSheet : item));
    setTripSheets(updated);
    saveStoredTripSheets(updated);

    // Update linked finance record in Buku Kas Operasional
    const linkedFinanceId = `FIN-TS-${targetId}`;
    let updatedFinances = asArray<OperationalFinance>(finances);
    let updatedPocketFlows = asArray<DriverPocketCashFlow>(pocketFlows);
    if (ts.totalPocketDisbursed > 0 && ts.pocketSettlementStatus !== 'pending') {
      const existingFinRec = updatedFinances.find(f => f.id === linkedFinanceId);
      const linkedFinance: OperationalFinance = {
        id: linkedFinanceId,
        date: ts.departureDate,
        vehicleId: ts.vehicleId,
        nopol: ts.nopol,
        driverId: ts.driverId,
        driverNip: ts.driverNip,
        driverName: ts.driverName,
        handoverBy: existingFinRec?.handoverBy || realDispatcher,
        receivedBy: ts.driverName,
        category: 'Uang Jalan / Sangu Supir',
        type: 'expense',
        companyId: newResolved.resolvedCompanyId,
        companyName: newResolved.resolvedCompanyName,
        amount: ts.totalPocketDisbursed,
        tripCode: ts.tripNumber,
        description: `Pencairan Uang Saku & Biaya Trip Sheet (${ts.tripNumber} / ${ts.suratJalanNumber}) - Rute: ${ts.originLocation} -> ${ts.destinationLocation} [Rekening: ${newResolved.resolvedAccountName}]`,
        paymentMethod: 'Rekening & Deposit Perusahaan',
        status: 'approved',
        receiptNumber: ts.suratJalanNumber || ts.tripNumber,
        receiptProofUrl: ts.tripProofUrl,
        accountId: newResolved.resolvedAccountId,
        accountName: newResolved.resolvedAccountName
      };
      const exists = Boolean(existingFinRec);
      updatedFinances = exists
        ? updatedFinances.map(f => (f.id === linkedFinanceId ? linkedFinance : f))
        : [linkedFinance, ...updatedFinances];
      setFinances(updatedFinances);
      pushToGas(exists ? 'updateFinance' : 'addFinance', linkedFinance);

      // Keep linked PKT-TS-* record synchronized while preserving original Kasir Pool inputter
      const linkedPocketId = `PKT-TS-${targetId}`;
      const existingPocketRec = updatedPocketFlows.find(p => p.id === linkedPocketId);
      if (existingPocketRec) {
        const syncedPocket: DriverPocketCashFlow = {
          ...existingPocketRec,
          date: ts.departureDate,
          driverId: ts.driverId,
          driverNip: ts.driverNip,
          driverName: ts.driverName,
          driverPhone: ts.driverPhone,
          helperName: ts.helperName,
          disbursedBy: existingPocketRec.disbursedBy || realDispatcher,
          receivedBy: ts.driverName,
          vehicleId: ts.vehicleId,
          nopol: ts.nopol,
          ownerCompany: newResolved.resolvedCompanyName || ts.ownerCompany,
          originLocation: ts.originLocation,
          destinationLocation: ts.destinationLocation,
          totalGiven: ts.totalPocketDisbursed,
          actualExpense: ts.actualTripExpense || ts.totalPocketDisbursed,
          remainingBalance: ts.pocketRemainingBalance ?? 0,
          status: ts.pocketSettlementStatus === 'settled' ? 'settled' : 'disbursed',
          accountId: newResolved.resolvedAccountId || existingPocketRec.accountId,
          accountName: newResolved.resolvedAccountName,
          sourceCompanyId: newResolved.resolvedCompanyId,
          sourceCompanyName: newResolved.resolvedCompanyName,
          notes: ts.notes
        };
        updatedPocketFlows = updatedPocketFlows.map(p => (p.id === linkedPocketId ? syncedPocket : p));
        setPocketFlows(updatedPocketFlows);
        saveStoredPocketFlows(updatedPocketFlows);
        pushToGas('updatePocketFlow', syncedPocket);
      }
    }

    createActivityLog(
      'tripsheet',
      'update',
      'Pembaruan Trip Sheet',
      `Pembaruan status/rute perjalanan ${ts.tripNumber} (${ts.nopol}) pada ${newResolved.resolvedAccountName} - Status: ${ts.status.toUpperCase()}.`,
      ts.id,
      ts.tripNumber,
      { status: ts.status, actualExpense: ts.actualTripExpense },
      'primary'
    );

    persistAll({
      vehicles: updatedVehicles,
      tripSheets: updated,
      accounts: workingAccounts,
      companyDeposits: workingDeposits,
      finances: updatedFinances,
      pocketFlows: updatedPocketFlows
    });
    pushToGas('updateTripSheet', enrichedTripSheet);
    showToast(`Data Trip Sheet ${ts.tripNumber}, Rekening Perusahaan & Buku Kas berhasil diperbarui!`);
  };

  const handleDeleteTripSheet = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const target = tripSheets.find(t => String(t.id).trim() === targetId);
    const updated = tripSheets.filter(t => String(t.id).trim() !== targetId);
    setTripSheets(updated);
    saveStoredTripSheets(updated);

    let updatedAccounts = safeAccounts;
    let updatedCompanyDeposits = safeDeposits;
    if (target && target.totalPocketDisbursed > 0 && target.pocketSettlementStatus !== 'pending') {
      const veh = vehicles.find(v => v.id === target.vehicleId || v.nopol === target.nopol);
      const resolved = resolveCentralCompanyAccountAndDeposit({
        accountId: target.pocketAccountId,
        accountName: target.pocketAccountName,
        companyId: target.companyId,
        companyName: target.companyName || target.ownerCompany || target.clientCompany,
        ownerCompany: veh?.ownerCompany,
        safeAccounts,
        safeDeposits
      });
      const refunded = applyCentralCashFlowDelta({
        safeAccounts,
        safeDeposits,
        account: resolved.matchedAccount,
        deposit: resolved.matchedDeposit,
        amountDelta: target.totalPocketDisbursed,
        isUsageAdjustment: true
      });
      updatedAccounts = refunded.updatedAccounts;
      updatedCompanyDeposits = refunded.updatedDeposits;
      setAccounts(updatedAccounts);
      setCompanyDeposits(updatedCompanyDeposits);
      saveStoredCompanyDeposits(updatedCompanyDeposits);
      if (refunded.changedAccount) pushToGas('updateAccount', refunded.changedAccount);
      if (refunded.changedDeposit) pushToGas('updateCompanyDeposit', refunded.changedDeposit);
    }

    const linkedFinanceId = `FIN-TS-${targetId}`;
    const updatedFinances = asArray<OperationalFinance>(finances).filter(
      f => String(f.id).trim() !== linkedFinanceId
    );
    setFinances(updatedFinances);

    const linkedPocketId = `PKT-TS-${targetId}`;
    const updatedPocketFlows = asArray<DriverPocketCashFlow>(pocketFlows).filter(
      p => String(p.id).trim() !== linkedPocketId
    );
    setPocketFlows(updatedPocketFlows);
    saveStoredPocketFlows(updatedPocketFlows);

    createActivityLog(
      'tripsheet',
      'delete',
      'Hapus Trip Sheet',
      `Penghapusan trip sheet ${target?.tripNumber || targetId} unit ${target?.nopol || '-'} & pengembalian saldo Rekening Perusahaan.`,
      targetId,
      target?.tripNumber || targetId,
      undefined,
      'danger'
    );

    persistAll({
      tripSheets: updated,
      accounts: updatedAccounts,
      companyDeposits: updatedCompanyDeposits,
      finances: updatedFinances,
      pocketFlows: updatedPocketFlows
    });
    pushToGas('deleteTripSheet', { id: targetId });
    pushToGas('deleteFinance', { id: linkedFinanceId });
    pushToGas('deletePocketFlow', { id: linkedPocketId });
    showToast(`Trip Sheet ${target?.tripNumber || targetId} berhasil dihapus & saldo Rekening Perusahaan dikembalikan`, 'info');
  };

  // --- Handlers: Arus Kas Peralatan & Perlengkapan Armada ---
  const handleAddEquipment = (eq: EquipmentCashFlow) => {
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const veh = vehicles.find(v => v.id === eq.vehicleId || v.nopol === eq.nopol);

    const resolved = resolveCentralCompanyAccountAndDeposit({
      accountId: eq.accountId,
      accountName: eq.accountName,
      companyName: eq.purchasedByCompany || eq.ownerCompany,
      ownerCompany: veh?.ownerCompany,
      safeAccounts,
      safeDeposits
    });

    const realEqHandover =
      eq.handoverBy && eq.handoverBy.trim() ? eq.handoverBy : getCurrentLoggedInCashier(userRole);
    const enrichedEq: EquipmentCashFlow = {
      ...eq,
      handoverBy: realEqHandover,
      accountId: resolved.resolvedAccountId || eq.accountId,
      accountName: resolved.resolvedAccountName,
      purchasedByCompany: resolved.resolvedCompanyName || eq.purchasedByCompany,
      ownerCompany: resolved.resolvedCompanyName || eq.ownerCompany
    };
    const updatedEquipment = [enrichedEq, ...equipmentList];
    setEquipmentList(updatedEquipment);
    saveStoredEquipment(updatedEquipment);

    let updatedAccounts = safeAccounts;
    let updatedCompanies = safeDeposits;
    let changedAccount: FinancialAccount | undefined;
    let changedDeposit: CompanyDeposit | undefined;

    if (eq.type === 'expense' && eq.totalAmount > 0) {
      const applied = applyCentralCashFlowDelta({
        safeAccounts,
        safeDeposits,
        account: resolved.matchedAccount,
        deposit: resolved.matchedDeposit,
        amountDelta: -eq.totalAmount,
        isUsageAdjustment: true
      });
      updatedAccounts = applied.updatedAccounts;
      updatedCompanies = applied.updatedDeposits;
      changedAccount = applied.changedAccount;
      changedDeposit = applied.changedDeposit;
      setAccounts(updatedAccounts);
      setCompanyDeposits(updatedCompanies);
      saveStoredCompanyDeposits(updatedCompanies);
    }

    // Integrasi otomatis ke Buku Kas Operasional & Laporan Terpadu
    let updatedFinances = asArray<OperationalFinance>(finances);
    if (eq.type === 'expense' && eq.totalAmount > 0) {
      const linkedFinance: OperationalFinance = {
        id: `FIN-EQP-${eq.id}`,
        date: eq.date,
        vehicleId: eq.vehicleId || 'POOL-GENERAL',
        nopol: eq.nopol || 'INVENTARIS POOL',
        driverId: eq.recipientDriverId,
        driverName: eq.recipientName || 'Logistik Peralatan',
        driverNip: eq.recipientNip,
        handoverBy: realEqHandover,
        receivedBy: eq.recipientName,
        category: 'Pembelian Peralatan & Perlengkapan',
        type: 'expense',
        companyId: resolved.resolvedCompanyId,
        companyName: resolved.resolvedCompanyName,
        amount: eq.totalAmount,
        description: `Belanja Peralatan [${eq.category}] ${eq.equipmentName} (${eq.quantity} ${eq.unit})${eq.supplierOrStore ? ` - Toko: ${eq.supplierOrStore}` : ''} [Rekening: ${resolved.resolvedAccountName}]`,
        paymentMethod: eq.paymentMethod || 'Rekening & Deposit Perusahaan',
        status: 'approved',
        receiptNumber: eq.receiptNumber,
        receiptProofUrl: eq.receiptProofUrl,
        accountId: resolved.resolvedAccountId,
        accountName: resolved.resolvedAccountName
      };
      updatedFinances = [linkedFinance, ...updatedFinances.filter(f => f.id !== linkedFinance.id)];
      setFinances(updatedFinances);
      pushToGas('addFinance', linkedFinance);
    }

    createActivityLog(
      'equipment',
      'create',
      'Belanja Peralatan Armada',
      `Pembelian ${eq.equipmentName} (${eq.quantity} ${eq.unit}) kategori ${eq.category} (${formatRupiah(eq.totalAmount)}) dari ${resolved.resolvedAccountName}.`,
      eq.id,
      eq.equipmentName,
      { item: eq.equipmentName, category: eq.category, cost: eq.totalAmount, account: resolved.resolvedAccountName },
      'success'
    );

    persistAll({
      accounts: updatedAccounts,
      companyDeposits: updatedCompanies,
      equipment: updatedEquipment,
      finances: updatedFinances
    });
    pushToGas('addEquipmentFlow', enrichedEq);
    if (changedAccount) pushToGas('updateAccount', changedAccount);
    if (changedDeposit) pushToGas('updateCompanyDeposit', changedDeposit);
    showToast(`Peralatan ${eq.equipmentName} (${formatRupiah(eq.totalAmount)}) tercatat pada ${resolved.resolvedAccountName} & tersinkron ke Spreadsheet!`);
  };

  const handleUpdateEquipment = (eq: EquipmentCashFlow) => {
    if (!eq?.id) return;
    const targetId = String(eq.id).trim();
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const oldEq = equipmentList.find(item => String(item.id).trim() === targetId);
    const veh = vehicles.find(v => v.id === eq.vehicleId || v.nopol === eq.nopol);
    const oldVeh = oldEq ? vehicles.find(v => v.id === oldEq.vehicleId || v.nopol === oldEq.nopol) : undefined;

    let workingAccounts = safeAccounts;
    let workingDeposits = safeDeposits;

    if (oldEq && oldEq.type === 'expense' && (oldEq.totalAmount || 0) > 0) {
      const oldResolved = resolveCentralCompanyAccountAndDeposit({
        accountId: oldEq.accountId,
        accountName: oldEq.accountName,
        companyName: oldEq.purchasedByCompany || oldEq.ownerCompany,
        ownerCompany: oldVeh?.ownerCompany,
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits
      });
      const reverted = applyCentralCashFlowDelta({
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits,
        account: oldResolved.matchedAccount,
        deposit: oldResolved.matchedDeposit,
        amountDelta: oldEq.totalAmount || 0,
        isUsageAdjustment: true
      });
      workingAccounts = reverted.updatedAccounts;
      workingDeposits = reverted.updatedDeposits;
      if (reverted.changedAccount) pushToGas('updateAccount', reverted.changedAccount);
      if (reverted.changedDeposit) pushToGas('updateCompanyDeposit', reverted.changedDeposit);
    }

    const newResolved = resolveCentralCompanyAccountAndDeposit({
      accountId: eq.accountId,
      accountName: eq.accountName,
      companyName: eq.purchasedByCompany || eq.ownerCompany,
      ownerCompany: veh?.ownerCompany,
      safeAccounts: workingAccounts,
      safeDeposits: workingDeposits
    });

    if (eq.type === 'expense' && (eq.totalAmount || 0) > 0) {
      const applied = applyCentralCashFlowDelta({
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits,
        account: newResolved.matchedAccount,
        deposit: newResolved.matchedDeposit,
        amountDelta: -(eq.totalAmount || 0),
        isUsageAdjustment: true
      });
      workingAccounts = applied.updatedAccounts;
      workingDeposits = applied.updatedDeposits;
      if (applied.changedAccount) pushToGas('updateAccount', applied.changedAccount);
      if (applied.changedDeposit) pushToGas('updateCompanyDeposit', applied.changedDeposit);
    }

    setAccounts(workingAccounts);
    setCompanyDeposits(workingDeposits);
    saveStoredCompanyDeposits(workingDeposits);

    const enrichedEq: EquipmentCashFlow = {
      ...eq,
      accountId: newResolved.resolvedAccountId || eq.accountId,
      accountName: newResolved.resolvedAccountName,
      purchasedByCompany: newResolved.resolvedCompanyName || eq.purchasedByCompany,
      ownerCompany: newResolved.resolvedCompanyName || eq.ownerCompany
    };
    const updated = equipmentList.map(item => (String(item.id).trim() === targetId ? enrichedEq : item));
    setEquipmentList(updated);
    saveStoredEquipment(updated);

    const linkedFinanceId = `FIN-EQP-${targetId}`;
    let updatedFinances = asArray<OperationalFinance>(finances);
    if (eq.type === 'expense' && eq.totalAmount > 0) {
      const linkedFinance: OperationalFinance = {
        id: linkedFinanceId,
        date: eq.date,
        vehicleId: eq.vehicleId || 'POOL-GENERAL',
        nopol: eq.nopol || 'INVENTARIS POOL',
        driverId: eq.recipientDriverId,
        driverName: eq.recipientName || 'Logistik Peralatan',
        driverNip: eq.recipientNip,
        handoverBy: eq.handoverBy,
        receivedBy: eq.recipientName,
        category: 'Pembelian Peralatan & Perlengkapan',
        type: 'expense',
        companyId: newResolved.resolvedCompanyId,
        companyName: newResolved.resolvedCompanyName,
        amount: eq.totalAmount,
        description: `Belanja Peralatan [${eq.category}] ${eq.equipmentName} (${eq.quantity} ${eq.unit})${eq.supplierOrStore ? ` - Toko: ${eq.supplierOrStore}` : ''} [Rekening: ${newResolved.resolvedAccountName}]`,
        paymentMethod: eq.paymentMethod || 'Rekening & Deposit Perusahaan',
        status: 'approved',
        receiptNumber: eq.receiptNumber,
        receiptProofUrl: eq.receiptProofUrl,
        accountId: newResolved.resolvedAccountId,
        accountName: newResolved.resolvedAccountName
      };
      const exists = updatedFinances.some(f => f.id === linkedFinanceId);
      updatedFinances = exists
        ? updatedFinances.map(f => (f.id === linkedFinanceId ? linkedFinance : f))
        : [linkedFinance, ...updatedFinances];
      setFinances(updatedFinances);
      pushToGas(exists ? 'updateFinance' : 'addFinance', linkedFinance);
    }

    createActivityLog(
      'equipment',
      'update',
      'Ubah Data Peralatan',
      `Pembaruan data peralatan/alat kerja ${eq.equipmentName} (${eq.category}) pada ${newResolved.resolvedAccountName}.`,
      eq.id,
      eq.equipmentName,
      undefined,
      'primary'
    );

    persistAll({
      accounts: workingAccounts,
      companyDeposits: workingDeposits,
      equipment: updated,
      finances: updatedFinances
    });
    pushToGas('updateEquipmentFlow', enrichedEq);
    showToast(`Data peralatan ${eq.equipmentName} & Rekening Perusahaan diperbarui!`);
  };

  const handleDeleteEquipment = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const target = equipmentList.find(e => String(e.id).trim() === targetId);
    const updated = equipmentList.filter(e => String(e.id).trim() !== targetId);
    setEquipmentList(updated);
    saveStoredEquipment(updated);

    let updatedAccounts = safeAccounts;
    let updatedCompanies = safeDeposits;
    if (target?.type === 'expense' && target.totalAmount > 0) {
      const veh = vehicles.find(v => v.id === target.vehicleId || v.nopol === target.nopol);
      const resolved = resolveCentralCompanyAccountAndDeposit({
        accountId: target.accountId,
        accountName: target.accountName,
        companyName: target.purchasedByCompany || target.ownerCompany,
        ownerCompany: veh?.ownerCompany,
        safeAccounts,
        safeDeposits
      });
      const refunded = applyCentralCashFlowDelta({
        safeAccounts,
        safeDeposits,
        account: resolved.matchedAccount,
        deposit: resolved.matchedDeposit,
        amountDelta: target.totalAmount,
        isUsageAdjustment: true
      });
      updatedAccounts = refunded.updatedAccounts;
      updatedCompanies = refunded.updatedDeposits;
      setAccounts(updatedAccounts);
      setCompanyDeposits(updatedCompanies);
      saveStoredCompanyDeposits(updatedCompanies);
      if (refunded.changedAccount) pushToGas('updateAccount', refunded.changedAccount);
      if (refunded.changedDeposit) pushToGas('updateCompanyDeposit', refunded.changedDeposit);
    }

    // Hanya hapus 1 transaksi kas yang ber-ID spesifik FIN-EQP-${targetId}
    const linkedFinanceId = `FIN-EQP-${targetId}`;
    const updatedFinances = asArray<OperationalFinance>(finances).filter(
      f => String(f.id).trim() !== linkedFinanceId
    );
    setFinances(updatedFinances);

    createActivityLog(
      'equipment',
      'delete',
      'Hapus Belanja Peralatan',
      `Penghapusan catatan belanja alat ${target?.equipmentName || targetId} & pengembalian saldo Rekening Perusahaan.`,
      targetId,
      target?.equipmentName || targetId,
      undefined,
      'danger'
    );

    persistAll({
      accounts: updatedAccounts,
      companyDeposits: updatedCompanies,
      equipment: updated,
      finances: updatedFinances
    });
    pushToGas('deleteEquipmentFlow', { id: targetId });
    pushToGas('deleteFinance', { id: linkedFinanceId });
    showToast(`Catatan peralatan ${target?.equipmentName || targetId} dihapus & saldo Rekening Perusahaan dikembalikan`, 'info');
  };

  // --- Handlers: Arus Kas Saku Driver Untuk Perjalanan ---
  const handleAddPocketFlow = (pf: DriverPocketCashFlow) => {
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const veh = vehicles.find(v => v.id === pf.vehicleId || v.nopol === pf.nopol);

    const resolved = resolveCentralCompanyAccountAndDeposit({
      accountId: pf.accountId,
      accountName: pf.accountName,
      companyId: pf.sourceCompanyId,
      companyName: pf.sourceCompanyName || pf.ownerCompany,
      ownerCompany: veh?.ownerCompany,
      safeAccounts,
      safeDeposits
    });

    const realDisbursedBy =
      pf.disbursedBy && pf.disbursedBy.trim() ? pf.disbursedBy : getCurrentLoggedInCashier(userRole);
    const enrichedPf: DriverPocketCashFlow = {
      ...pf,
      disbursedBy: realDisbursedBy,
      accountId: resolved.resolvedAccountId || pf.accountId,
      accountName: resolved.resolvedAccountName,
      sourceCompanyId: resolved.resolvedCompanyId || pf.sourceCompanyId,
      sourceCompanyName: resolved.resolvedCompanyName || pf.sourceCompanyName,
      ownerCompany: resolved.resolvedCompanyName || pf.ownerCompany
    };
    const updatedFlows = [enrichedPf, ...asArray<DriverPocketCashFlow>(pocketFlows)];
    setPocketFlows(updatedFlows);
    saveStoredPocketFlows(updatedFlows);

    const {
      updatedAccounts,
      updatedDeposits: updatedCompanyDeposits,
      changedAccount,
      changedDeposit
    } = applyCentralCashFlowDelta({
      safeAccounts,
      safeDeposits,
      account: resolved.matchedAccount,
      deposit: resolved.matchedDeposit,
      amountDelta: -(pf.totalGiven || 0),
      isUsageAdjustment: true
    });

    setAccounts(updatedAccounts);
    setCompanyDeposits(updatedCompanyDeposits);
    saveStoredCompanyDeposits(updatedCompanyDeposits);

    // Integrasi otomatis ke Buku Kas Operasional & Trip Sheet
    let updatedFinances = asArray<OperationalFinance>(finances);
    if (pf.totalGiven > 0) {
      const linkedFinance: OperationalFinance = {
        id: `FIN-SAKU-${pf.id}`,
        date: pf.date,
        vehicleId: pf.vehicleId,
        nopol: pf.nopol,
        driverId: pf.driverId,
        driverName: pf.driverName,
        driverNip: pf.driverNip,
        handoverBy: realDisbursedBy,
        receivedBy: pf.receivedBy || pf.driverName,
        category: 'Uang Jalan & Saku Supir',
        type: 'expense',
        companyId: resolved.resolvedCompanyId,
        companyName: resolved.resolvedCompanyName,
        amount: pf.totalGiven,
        tripCode: pf.tripCode,
        description: `Pencairan Saku Driver (${pf.tripCode}) - Rute: ${pf.originLocation} -> ${pf.destinationLocation} [Rekening: ${resolved.resolvedAccountName}]`,
        paymentMethod: pf.paymentMethod || 'Rekening & Deposit Perusahaan',
        status: 'approved',
        receiptNumber: pf.tripCode,
        receiptProofUrl: pf.receiptProofUrl,
        accountId: resolved.resolvedAccountId,
        accountName: resolved.resolvedAccountName
      };
      updatedFinances = [linkedFinance, ...updatedFinances.filter(f => f.id !== linkedFinance.id)];
      setFinances(updatedFinances);
      pushToGas('addFinance', linkedFinance);
    }

    let updatedTripSheets = asArray<TripSheet>(tripSheets);
    if (pf.tripCode) {
      const hasMatchingTrip = updatedTripSheets.some(t => t.tripNumber === pf.tripCode);
      if (hasMatchingTrip) {
        updatedTripSheets = updatedTripSheets.map(t =>
          t.tripNumber === pf.tripCode
            ? { ...t, totalPocketDisbursed: pf.totalGiven }
            : t
        );
        setTripSheets(updatedTripSheets);
        saveStoredTripSheets(updatedTripSheets);
      }
    }

    createActivityLog(
      'pocket_money',
      'create',
      'Pencairan Uang Saku Driver',
      `Pencairan uang saku perjalanan ${pf.tripCode} supir ${pf.driverName} (${pf.nopol}) sebesar ${formatRupiah(pf.totalGiven)} dari Rekening Perusahaan ${resolved.resolvedAccountName}.`,
      pf.id,
      pf.tripCode,
      { driver: pf.driverName, nopol: pf.nopol, amount: pf.totalGiven, company: resolved.resolvedCompanyName, account: resolved.resolvedAccountName },
      'success'
    );

    persistAll({
      accounts: updatedAccounts,
      companyDeposits: updatedCompanyDeposits,
      pocketFlows: updatedFlows,
      finances: updatedFinances,
      tripSheets: updatedTripSheets
    });
    pushToGas('addPocketFlow', enrichedPf);
    if (changedAccount) pushToGas('updateAccount', changedAccount);
    if (changedDeposit) pushToGas('updateCompanyDeposit', changedDeposit);
    showToast(`Uang saku ${pf.driverName} (${formatRupiah(pf.totalGiven)}) dicairkan dari ${resolved.resolvedAccountName} & tersinkron ke Spreadsheet!`);
  };

  const handleUpdatePocketFlow = (pf: DriverPocketCashFlow) => {
    if (!pf?.id) return;
    const targetId = String(pf.id).trim();
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const oldPf = asArray<DriverPocketCashFlow>(pocketFlows).find(item => String(item.id).trim() === targetId);
    const veh = vehicles.find(v => v.id === pf.vehicleId || v.nopol === pf.nopol);
    const oldVeh = oldPf ? vehicles.find(v => v.id === oldPf.vehicleId || v.nopol === oldPf.nopol) : undefined;

    let workingAccounts = safeAccounts;
    let workingDeposits = safeDeposits;

    if (oldPf && (oldPf.totalGiven || 0) > 0) {
      const oldResolved = resolveCentralCompanyAccountAndDeposit({
        accountId: oldPf.accountId,
        accountName: oldPf.accountName,
        companyId: oldPf.sourceCompanyId,
        companyName: oldPf.sourceCompanyName || oldPf.ownerCompany,
        ownerCompany: oldVeh?.ownerCompany,
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits
      });
      const reverted = applyCentralCashFlowDelta({
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits,
        account: oldResolved.matchedAccount,
        deposit: oldResolved.matchedDeposit,
        amountDelta: oldPf.totalGiven || 0,
        isUsageAdjustment: true
      });
      workingAccounts = reverted.updatedAccounts;
      workingDeposits = reverted.updatedDeposits;
      if (reverted.changedAccount) pushToGas('updateAccount', reverted.changedAccount);
      if (reverted.changedDeposit) pushToGas('updateCompanyDeposit', reverted.changedDeposit);
    }

    const newResolved = resolveCentralCompanyAccountAndDeposit({
      accountId: pf.accountId,
      accountName: pf.accountName,
      companyId: pf.sourceCompanyId,
      companyName: pf.sourceCompanyName || pf.ownerCompany,
      ownerCompany: veh?.ownerCompany,
      safeAccounts: workingAccounts,
      safeDeposits: workingDeposits
    });

    if ((pf.totalGiven || 0) > 0) {
      const applied = applyCentralCashFlowDelta({
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits,
        account: newResolved.matchedAccount,
        deposit: newResolved.matchedDeposit,
        amountDelta: -(pf.totalGiven || 0),
        isUsageAdjustment: true
      });
      workingAccounts = applied.updatedAccounts;
      workingDeposits = applied.updatedDeposits;
      if (applied.changedAccount) pushToGas('updateAccount', applied.changedAccount);
      if (applied.changedDeposit) pushToGas('updateCompanyDeposit', applied.changedDeposit);
    }

    setAccounts(workingAccounts);
    setCompanyDeposits(workingDeposits);
    saveStoredCompanyDeposits(workingDeposits);

    const enrichedPf: DriverPocketCashFlow = {
      ...pf,
      accountId: newResolved.resolvedAccountId || pf.accountId,
      accountName: newResolved.resolvedAccountName,
      sourceCompanyId: newResolved.resolvedCompanyId || pf.sourceCompanyId,
      sourceCompanyName: newResolved.resolvedCompanyName || pf.sourceCompanyName,
      ownerCompany: newResolved.resolvedCompanyName || pf.ownerCompany
    };
    const updated = asArray<DriverPocketCashFlow>(pocketFlows).map(item => (String(item.id).trim() === targetId ? enrichedPf : item));
    setPocketFlows(updated);
    saveStoredPocketFlows(updated);

    const linkedFinanceId = `FIN-SAKU-${targetId}`;
    let updatedFinances = asArray<OperationalFinance>(finances);
    if (pf.totalGiven > 0) {
      const linkedFinance: OperationalFinance = {
        id: linkedFinanceId,
        date: pf.date,
        vehicleId: pf.vehicleId,
        nopol: pf.nopol,
        driverId: pf.driverId,
        driverName: pf.driverName,
        driverNip: pf.driverNip,
        handoverBy: pf.disbursedBy,
        receivedBy: pf.receivedBy || pf.driverName,
        category: 'Uang Jalan & Saku Supir',
        type: 'expense',
        companyId: newResolved.resolvedCompanyId,
        companyName: newResolved.resolvedCompanyName,
        amount: pf.totalGiven,
        tripCode: pf.tripCode,
        description: `Pencairan Saku Driver (${pf.tripCode}) - Rute: ${pf.originLocation} -> ${pf.destinationLocation} [Rekening: ${newResolved.resolvedAccountName}]`,
        paymentMethod: pf.paymentMethod || 'Rekening & Deposit Perusahaan',
        status: 'approved',
        receiptNumber: pf.tripCode,
        receiptProofUrl: pf.receiptProofUrl,
        accountId: newResolved.resolvedAccountId,
        accountName: newResolved.resolvedAccountName
      };
      const exists = updatedFinances.some(f => f.id === linkedFinanceId);
      updatedFinances = exists
        ? updatedFinances.map(f => (f.id === linkedFinanceId ? linkedFinance : f))
        : [linkedFinance, ...updatedFinances];
      setFinances(updatedFinances);
      pushToGas(exists ? 'updateFinance' : 'addFinance', linkedFinance);
    }

    createActivityLog(
      'pocket_money',
      'update',
      'Rekonsiliasi / Ubah Uang Saku',
      `Penyelesaian / update uang saku ${pf.tripCode} supir ${pf.driverName} pada ${newResolved.resolvedAccountName} - Status: ${pf.status.toUpperCase()}.`,
      pf.id,
      pf.tripCode,
      { status: pf.status, real: pf.actualExpense, balance: pf.remainingBalance },
      'primary'
    );

    persistAll({
      accounts: workingAccounts,
      companyDeposits: workingDeposits,
      pocketFlows: updated,
      finances: updatedFinances
    });
    pushToGas('updatePocketFlow', enrichedPf);
    showToast(`Data uang saku ${pf.tripCode} & Rekening Perusahaan berhasil diperbarui!`);
  };

  const handleDeletePocketFlow = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const safeFlows = asArray<DriverPocketCashFlow>(pocketFlows);
    const target = safeFlows.find(p => String(p.id).trim() === targetId);
    const updated = safeFlows.filter(p => String(p.id).trim() !== targetId);
    setPocketFlows(updated);
    saveStoredPocketFlows(updated);

    let updatedAccounts = safeAccounts;
    let updatedCompanyDeposits = safeDeposits;
    if (target && target.totalGiven > 0) {
      const veh = vehicles.find(v => v.id === target.vehicleId || v.nopol === target.nopol);
      const resolved = resolveCentralCompanyAccountAndDeposit({
        accountId: target.accountId,
        accountName: target.accountName,
        companyId: target.sourceCompanyId,
        companyName: target.sourceCompanyName || target.ownerCompany,
        ownerCompany: veh?.ownerCompany,
        safeAccounts,
        safeDeposits
      });
      const refunded = applyCentralCashFlowDelta({
        safeAccounts,
        safeDeposits,
        account: resolved.matchedAccount,
        deposit: resolved.matchedDeposit,
        amountDelta: target.totalGiven,
        isUsageAdjustment: true
      });
      updatedAccounts = refunded.updatedAccounts;
      updatedCompanyDeposits = refunded.updatedDeposits;
      setAccounts(updatedAccounts);
      setCompanyDeposits(updatedCompanyDeposits);
      saveStoredCompanyDeposits(updatedCompanyDeposits);
      if (refunded.changedAccount) pushToGas('updateAccount', refunded.changedAccount);
      if (refunded.changedDeposit) pushToGas('updateCompanyDeposit', refunded.changedDeposit);
    }

    // Hanya hapus 1 transaksi kas yang ber-ID spesifik FIN-SAKU-${targetId}
    const linkedFinanceId = `FIN-SAKU-${targetId}`;
    const updatedFinances = asArray<OperationalFinance>(finances).filter(
      f => String(f.id).trim() !== linkedFinanceId
    );
    setFinances(updatedFinances);

    createActivityLog(
      'pocket_money',
      'delete',
      'Hapus Uang Saku Driver',
      `Penghapusan catatan uang saku ${target?.tripCode || targetId} supir ${target?.driverName || '-'} & pengembalian saldo Rekening Perusahaan.`,
      targetId,
      target?.tripCode || targetId,
      undefined,
      'danger'
    );

    persistAll({
      accounts: updatedAccounts,
      companyDeposits: updatedCompanyDeposits,
      pocketFlows: updated,
      finances: updatedFinances
    });
    pushToGas('deletePocketFlow', { id: targetId });
    pushToGas('deleteFinance', { id: linkedFinanceId });
    showToast(`Catatan uang saku ${target?.tripCode || targetId} dihapus & saldo Rekening Perusahaan dikembalikan.`, 'info');
  };

  // --- Handlers: Maintenance ---
  const handleAddMaintenance = (m: MaintenanceRecord) => {
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);

    const updatedVehicles = vehicles.map(v => {
      if (v.id === m.vehicleId || v.nopol === m.nopol) {
        return {
          ...v,
          lastServiceDate: m.serviceDate,
          lastServiceKm: m.odometerAtService,
          status: m.status === 'in_progress' ? ('maintenance' as const) : v.status
        };
      }
      return v;
    });
    setVehicles(updatedVehicles);

    // Centrally resolve Rekening Perusahaan & Deposit Perusahaan
    const veh = vehicles.find(v => v.id === m.vehicleId || v.nopol === m.nopol);
    const resolved = resolveCentralCompanyAccountAndDeposit({
      accountId: m.accountId,
      accountName: m.accountName,
      companyId: m.companyId,
      companyName: m.companyName,
      ownerCompany: veh?.ownerCompany,
      safeAccounts,
      safeDeposits
    });

    const enrichedMaint: MaintenanceRecord = {
      ...m,
      companyId: resolved.resolvedCompanyId || m.companyId,
      companyName: resolved.resolvedCompanyName || m.companyName,
      accountId: resolved.resolvedAccountId || m.accountId,
      accountName: resolved.resolvedAccountName
    };
    const updatedMaint = [enrichedMaint, ...maintenance];
    setMaintenance(updatedMaint);

    const {
      updatedAccounts,
      updatedDeposits: updatedCompanyDeposits,
      changedAccount,
      changedDeposit: updatedDepObj
    } = applyCentralCashFlowDelta({
      safeAccounts,
      safeDeposits,
      account: resolved.matchedAccount,
      deposit: resolved.matchedDeposit,
      amountDelta: -(m.totalCost || 0),
      isUsageAdjustment: true
    });

    setAccounts(updatedAccounts);
    setCompanyDeposits(updatedCompanyDeposits);
    saveStoredCompanyDeposits(updatedCompanyDeposits);

    // Automatically synchronize service history to Buku Kas Operasional
    let nextFinances = asArray<OperationalFinance>(finances);
    let createdFinance: OperationalFinance | undefined;
    if (m.totalCost > 0) {
      const newFinance: OperationalFinance = {
        id: `FIN-SRV-${m.id}`,
        date: m.serviceDate,
        vehicleId: m.vehicleId,
        nopol: m.nopol,
        driverId: m.driverId,
        driverNip: m.driverNip,
        driverName: m.driverName || 'Mekanik Bengkel',
        category: 'Biaya Perawatan & Sparepart',
        type: 'expense',
        companyId: resolved.resolvedCompanyId,
        companyName: resolved.resolvedCompanyName,
        amount: m.totalCost,
        description: `SPK Servis Bengkel ${m.nopol} (${m.workOrderNumber}) - ${m.serviceType}: ${m.workshopName} [Rekening: ${resolved.resolvedAccountName}]`,
        paymentMethod: 'Rekening & Deposit Perusahaan',
        status: 'approved',
        receiptNumber: m.workOrderNumber,
        receiptProofUrl: m.receiptProofUrl,
        accountId: resolved.resolvedAccountId,
        accountName: resolved.resolvedAccountName
      };
      createdFinance = newFinance;
      nextFinances = [newFinance, ...nextFinances.filter(f => f.id !== newFinance.id)];
      setFinances(nextFinances);
    }

    createActivityLog(
      'maintenance',
      'create',
      'SPK Servis Bengkel Baru',
      `Penerbitan SPK servis ${m.serviceType} unit ${m.nopol} di ${m.workshopName} (${formatRupiah(m.totalCost)}) - Rekening: ${resolved.resolvedAccountName}.`,
      m.id,
      m.nopol,
      { workshop: m.workshopName, totalCost: m.totalCost, status: m.status, company: resolved.resolvedCompanyName, account: resolved.resolvedAccountName },
      'success'
    );

    persistAll({
      vehicles: updatedVehicles,
      finances: nextFinances,
      maintenance: updatedMaint,
      accounts: updatedAccounts,
      companyDeposits: updatedCompanyDeposits
    });
    pushToGas('addMaintenance', enrichedMaint);
    if (createdFinance) pushToGas('addFinance', createdFinance);
    if (updatedDepObj) pushToGas('updateCompanyDeposit', updatedDepObj);
    if (changedAccount) pushToGas('updateAccount', changedAccount);
    showToast(`SPK Perawatan ${m.nopol} (${formatRupiah(m.totalCost)}) tersimpan, Rekening Perusahaan (${resolved.resolvedAccountName}) & Spreadsheet tersinkron!`);
  };

  const handleUpdateMaintenance = (m: MaintenanceRecord) => {
    if (!m?.id) return;
    const targetId = String(m.id).trim();
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const oldMaint = maintenance.find(item => String(item.id).trim() === targetId);
    const veh = vehicles.find(v => v.id === m.vehicleId || v.nopol === m.nopol);
    const oldVeh = oldMaint ? vehicles.find(v => v.id === oldMaint.vehicleId || v.nopol === oldMaint.nopol) : undefined;

    let workingAccounts = safeAccounts;
    let workingDeposits = safeDeposits;

    if (oldMaint && (oldMaint.totalCost || 0) > 0) {
      const oldResolved = resolveCentralCompanyAccountAndDeposit({
        accountId: oldMaint.accountId,
        accountName: oldMaint.accountName,
        companyId: oldMaint.companyId,
        companyName: oldMaint.companyName,
        ownerCompany: oldVeh?.ownerCompany,
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits
      });
      const reverted = applyCentralCashFlowDelta({
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits,
        account: oldResolved.matchedAccount,
        deposit: oldResolved.matchedDeposit,
        amountDelta: oldMaint.totalCost || 0,
        isUsageAdjustment: true
      });
      workingAccounts = reverted.updatedAccounts;
      workingDeposits = reverted.updatedDeposits;
      if (reverted.changedAccount) pushToGas('updateAccount', reverted.changedAccount);
      if (reverted.changedDeposit) pushToGas('updateCompanyDeposit', reverted.changedDeposit);
    }

    const newResolved = resolveCentralCompanyAccountAndDeposit({
      accountId: m.accountId,
      accountName: m.accountName,
      companyId: m.companyId,
      companyName: m.companyName,
      ownerCompany: veh?.ownerCompany,
      safeAccounts: workingAccounts,
      safeDeposits: workingDeposits
    });

    if ((m.totalCost || 0) > 0) {
      const applied = applyCentralCashFlowDelta({
        safeAccounts: workingAccounts,
        safeDeposits: workingDeposits,
        account: newResolved.matchedAccount,
        deposit: newResolved.matchedDeposit,
        amountDelta: -(m.totalCost || 0),
        isUsageAdjustment: true
      });
      workingAccounts = applied.updatedAccounts;
      workingDeposits = applied.updatedDeposits;
      if (applied.changedAccount) pushToGas('updateAccount', applied.changedAccount);
      if (applied.changedDeposit) pushToGas('updateCompanyDeposit', applied.changedDeposit);
    }

    setAccounts(workingAccounts);
    setCompanyDeposits(workingDeposits);
    saveStoredCompanyDeposits(workingDeposits);

    const enrichedMaint: MaintenanceRecord = {
      ...m,
      companyId: newResolved.resolvedCompanyId || m.companyId,
      companyName: newResolved.resolvedCompanyName || m.companyName,
      accountId: newResolved.resolvedAccountId || m.accountId,
      accountName: newResolved.resolvedAccountName
    };
    const updated = maintenance.map(item => (String(item.id).trim() === targetId ? enrichedMaint : item));
    setMaintenance(updated);

    const linkedFinanceId = `FIN-SRV-${targetId}`;
    let updatedFinances = asArray<OperationalFinance>(finances);
    if (m.totalCost > 0) {
      const linkedFinance: OperationalFinance = {
        id: linkedFinanceId,
        date: m.serviceDate,
        vehicleId: m.vehicleId,
        nopol: m.nopol,
        driverId: m.driverId,
        driverNip: m.driverNip,
        driverName: m.driverName || 'Mekanik Bengkel',
        category: 'Biaya Perawatan & Sparepart',
        type: 'expense',
        companyId: newResolved.resolvedCompanyId,
        companyName: newResolved.resolvedCompanyName,
        amount: m.totalCost,
        description: `SPK Servis Bengkel ${m.nopol} (${m.workOrderNumber}) - ${m.serviceType}: ${m.workshopName} [Rekening: ${newResolved.resolvedAccountName}]`,
        paymentMethod: 'Rekening & Deposit Perusahaan',
        status: 'approved',
        receiptNumber: m.workOrderNumber,
        receiptProofUrl: m.receiptProofUrl,
        accountId: newResolved.resolvedAccountId,
        accountName: newResolved.resolvedAccountName
      };
      const exists = updatedFinances.some(f => f.id === linkedFinanceId);
      updatedFinances = exists
        ? updatedFinances.map(f => (f.id === linkedFinanceId ? linkedFinance : f))
        : [linkedFinance, ...updatedFinances];
      setFinances(updatedFinances);
      pushToGas(exists ? 'updateFinance' : 'addFinance', linkedFinance);
    }

    createActivityLog(
      'maintenance',
      'update',
      'Ubah SPK Perawatan',
      `Pembaruan data servis unit ${m.nopol} (${m.serviceType}) pada ${newResolved.resolvedAccountName}.`,
      m.id,
      m.nopol,
      undefined,
      'primary'
    );
    persistAll({
      maintenance: updated,
      finances: updatedFinances,
      accounts: workingAccounts,
      companyDeposits: workingDeposits
    });
    pushToGas('updateMaintenance', enrichedMaint);
    showToast('Data perawatan, Rekening Perusahaan & Buku Kas berhasil diperbarui!');
  };

  const handleDeleteMaintenance = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const target = maintenance.find(m => String(m.id).trim() === targetId);
    const updated = maintenance.filter(m => String(m.id).trim() !== targetId);
    setMaintenance(updated);

    let updatedAccounts = safeAccounts;
    let updatedCompanyDeposits = safeDeposits;
    if (target && target.totalCost > 0) {
      const veh = vehicles.find(v => v.id === target.vehicleId || v.nopol === target.nopol);
      const resolved = resolveCentralCompanyAccountAndDeposit({
        accountId: target.accountId,
        accountName: target.accountName,
        companyId: target.companyId,
        companyName: target.companyName,
        ownerCompany: veh?.ownerCompany,
        safeAccounts,
        safeDeposits
      });
      const refunded = applyCentralCashFlowDelta({
        safeAccounts,
        safeDeposits,
        account: resolved.matchedAccount,
        deposit: resolved.matchedDeposit,
        amountDelta: target.totalCost,
        isUsageAdjustment: true
      });
      updatedAccounts = refunded.updatedAccounts;
      updatedCompanyDeposits = refunded.updatedDeposits;
      setAccounts(updatedAccounts);
      setCompanyDeposits(updatedCompanyDeposits);
      saveStoredCompanyDeposits(updatedCompanyDeposits);
      if (refunded.changedAccount) pushToGas('updateAccount', refunded.changedAccount);
      if (refunded.changedDeposit) pushToGas('updateCompanyDeposit', refunded.changedDeposit);
    }

    const linkedFinanceId = `FIN-SRV-${targetId}`;
    const updatedFinances = asArray<OperationalFinance>(finances).filter(
      f => String(f.id).trim() !== linkedFinanceId
    );
    setFinances(updatedFinances);

    createActivityLog(
      'maintenance',
      'delete',
      'Hapus SPK Perawatan',
      `Penghapusan data servis bengkel ${target?.nopol || targetId} & pengembalian saldo Rekening Perusahaan.`,
      targetId,
      target?.nopol || targetId,
      undefined,
      'danger'
    );
    persistAll({
      maintenance: updated,
      finances: updatedFinances,
      accounts: updatedAccounts,
      companyDeposits: updatedCompanyDeposits
    });
    pushToGas('deleteMaintenance', { id: targetId });
    pushToGas('deleteFinance', { id: linkedFinanceId });
    showToast('Data perawatan dihapus & saldo Rekening Perusahaan dikembalikan', 'info');
  };

  // --- Handlers: Drivers ---
  const handleAddDriver = (d: Driver) => {
    const updated = [d, ...drivers];
    setDrivers(updated);
    createActivityLog(
      'driver',
      'create',
      'Tambah Supir Baru',
      `Pendaftaran pengemudi baru: ${d.name} (${d.simType}, No. SIM: ${d.simNumber}).`,
      d.id,
      d.name,
      { phone: d.phone, simType: d.simType, assignedVehicle: d.assignedVehicle },
      'success'
    );
    persistAll({ drivers: updated });
    pushToGas('addDriver', d);
    showToast(`Supir ${d.name} berhasil ditambahkan!`);
  };

  const handleUpdateDriver = (d: Driver) => {
    if (!d?.id) return;
    const targetId = String(d.id).trim();
    const updated = drivers.map(item => (String(item.id).trim() === targetId ? d : item));
    setDrivers(updated);
    createActivityLog(
      'driver',
      'update',
      'Ubah Data Supir',
      `Pembaruan informasi data pribadi/SIM supir ${d.name}.`,
      d.id,
      d.name,
      undefined,
      'primary'
    );
    persistAll({ drivers: updated });
    pushToGas('updateDriver', d);
    showToast(`Data supir ${d.name} diperbarui!`);
  };

  const handleDeleteDriver = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const target = drivers.find(item => String(item.id).trim() === targetId);
    const updated = drivers.filter(item => String(item.id).trim() !== targetId);
    setDrivers(updated);
    createActivityLog(
      'driver',
      'delete',
      'Hapus Profil Supir',
      `Penghapusan profil pengemudi ${target?.name || targetId} dari sistem.`,
      targetId,
      target?.name || targetId,
      undefined,
      'danger'
    );
    persistAll({ drivers: updated });
    pushToGas('deleteDriver', { id: targetId });
    showToast('Data supir dihapus', 'info');
  };

  // --- Handlers: Inventory Sparepart (Baru & Bekas) ---
  const handleAddSparepartItem = (item: SparepartInventoryItem) => {
    const updated = [item, ...sparepartInventory];
    setSparepartInventory(updated);
    saveStoredSparepartInventory(updated);
    createActivityLog(
      'sparepart_inventory',
      'create',
      `Tambah Sparepart ${item.condition === 'baru' ? 'Baru (OEM)' : 'Bekas / Copotan'}`,
      `Penambahan item inventory [${item.partCode}] ${item.partName} (${item.stockQty} ${item.unit}, Kondisi: ${item.condition.toUpperCase()}).`,
      item.id,
      item.partName,
      { partCode: item.partCode, condition: item.condition, stockQty: item.stockQty, originNopol: item.originNopol },
      'success'
    );
    persistAll({ sparepartInventory: updated });
    pushToGas('addSparepart', item);
    showToast(`Sparepart ${item.partName} berhasil disimpan ke Gudang!`);
  };

  const handleUpdateSparepartItem = (item: SparepartInventoryItem) => {
    if (!item?.id) return;
    const targetId = String(item.id).trim();
    const updated = sparepartInventory.map(p => (String(p.id).trim() === targetId ? item : p));
    setSparepartInventory(updated);
    saveStoredSparepartInventory(updated);
    createActivityLog(
      'sparepart_inventory',
      'update',
      'Perbarui Data Inventory Sparepart',
      `Pembaruan data/stok [${item.partCode}] ${item.partName} (Stok: ${item.stockQty} ${item.unit}).`,
      item.id,
      item.partName,
      { partCode: item.partCode, condition: item.condition, stockQty: item.stockQty },
      'primary'
    );
    persistAll({ sparepartInventory: updated });
    pushToGas('updateSparepart', item);
    showToast(`Data sparepart ${item.partCode} diperbarui!`);
  };

  const handleDeleteSparepartItem = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const target = sparepartInventory.find(p => String(p.id).trim() === targetId);
    const updated = sparepartInventory.filter(p => String(p.id).trim() !== targetId);
    setSparepartInventory(updated);
    saveStoredSparepartInventory(updated);
    createActivityLog(
      'sparepart_inventory',
      'delete',
      'Hapus Item Inventory Sparepart',
      `Penghapusan item sparepart ${target?.partName || targetId} dari gudang.`,
      targetId,
      target?.partName || targetId,
      undefined,
      'danger'
    );
    persistAll({ sparepartInventory: updated });
    pushToGas('deleteSparepart', { id: targetId });
    showToast(`Item sparepart ${target?.partCode || targetId} dihapus.`, 'info');
  };

  const handleRecordSparepartMovement = (mov: SparepartStockMovement, updatedItem: SparepartInventoryItem) => {
    const updatedMovements = [mov, ...sparepartMovements];
    const updatedInventory = sparepartInventory.map(p => (String(p.id).trim() === String(updatedItem.id).trim() ? updatedItem : p));
    setSparepartMovements(updatedMovements);
    setSparepartInventory(updatedInventory);
    saveStoredSparepartMovements(updatedMovements);
    saveStoredSparepartInventory(updatedInventory);
    createActivityLog(
      'sparepart_inventory',
      'status_change',
      'Mutasi & Serah Terima Gudang Sparepart',
      `Mutasi ${mov.movementType} untuk [${mov.partCode}] ${mov.partName} sebanyak ${mov.qty} ${mov.unit} ${mov.nopol ? `pada unit ${mov.nopol}` : ''} ${mov.driverName ? `(Driver: ${mov.driverName})` : ''}.`,
      mov.id,
      mov.partName,
      { qty: mov.qty, nopol: mov.nopol, driverName: mov.driverName, workOrderNumber: mov.workOrderNumber },
      'info'
    );
    persistAll({ sparepartInventory: updatedInventory, sparepartMovements: updatedMovements });
    pushToGas('addSparepartMovement', mov);
    pushToGas('updateSparepart', updatedItem);
    showToast(`Mutasi stok ${mov.partName} berhasil dicatat! Sisa stok: ${updatedItem.stockQty} ${updatedItem.unit}`);
  };

  const handleDeleteSparepartMovement = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const updated = sparepartMovements.filter(m => String(m.id).trim() !== targetId);
    setSparepartMovements(updated);
    saveStoredSparepartMovements(updated);
    persistAll({ sparepartMovements: updated });
    pushToGas('deleteSparepartMovement', { id: targetId });
    showToast('Riwayat mutasi sparepart yang dipilih berhasil dihapus.', 'info');
  };

  // --- Handlers: Users & Account Management ---
  const handleAddUserAccount = (usr: UserAccount) => {
    const updated = [usr, ...users];
    setUsers(updated);
    saveStoredUserAccounts(updated);
    createActivityLog(
      'user',
      'create',
      'Tambah Akun Staf Baru',
      `Pembuatan akun staf pengguna baru: ${usr.name} dengan peran ${usr.role.toUpperCase()} (${usr.department}).`,
      usr.id,
      usr.name,
      { email: usr.email, role: usr.role, department: usr.department },
      'success'
    );
    persistAll({ users: updated });
    pushToGas('addUser', usr);
    showToast(`Pengguna baru ${usr.name} (${usr.role.toUpperCase()}) berhasil dibuat!`);
  };

  const handleUpdateUserAccount = (usr: UserAccount) => {
    if (!usr?.id) return;
    const targetId = String(usr.id).trim();
    const normalizedTabs = normalizeAllowedModules(usr.allowedTabs, usr.role, true);
    const normalizedUser: UserAccount = {
      ...usr,
      allowedTabs: normalizedTabs,
      ...( { allowedModulesJson: JSON.stringify(normalizedTabs) } as any )
    };
    const updated = users.map(u => (String(u.id).trim() === targetId ? normalizedUser : u));
    setUsers(updated);
    saveStoredUserAccounts(updated);

    // Only sync active session if the edited record is the currently active user account
    if (
      authSession &&
      (String(authSession.userId).trim() === targetId ||
        String(currentUserId).trim() === targetId)
    ) {
      const updatedSession: AuthSession = {
        ...authSession,
        userId: normalizedUser.id,
        userName: normalizedUser.name,
        email: normalizedUser.email,
        department: normalizedUser.department,
        userRole: normalizedUser.role,
        allowedTabs: normalizedUser.allowedTabs
      };
      setAuthSession(updatedSession);
      saveStoredAuthSession(updatedSession);
      setUserRole(normalizedUser.role);
      saveStoredUserRole(normalizedUser.role);
      if (!isTabPermitted(normalizedUser.role, currentTab, normalizedUser.allowedTabs)) {
        setCurrentTab(normalizedUser.allowedTabs[0] || 'dashboard');
      }
    }

    createActivityLog(
      'user',
      'update',
      'Ubah Profil & Modul Aktif Akun Staf',
      `Pembaruan profil & centang modul aktif pengguna ${normalizedUser.name} (${normalizedUser.role.toUpperCase()} - ${normalizedUser.allowedTabs?.length || 0} modul aktif).`,
      normalizedUser.id,
      normalizedUser.name,
      { role: normalizedUser.role, activeModulesCount: normalizedUser.allowedTabs?.length || 0 },
      'primary'
    );
    persistAll({ users: updated });
    pushToGas('updateUser', normalizedUser);
    showToast(`Profil & hak akses modul ${normalizedUser.name} berhasil diperbarui!`);
  };

  const handleDeleteUserAccount = (userId: string) => {
    const targetId = String(userId || '').trim();
    if (!targetId) return;
    const target = users.find(u => String(u.id).trim() === targetId);
    const updated = users.filter(u => String(u.id).trim() !== targetId);
    setUsers(updated);
    saveStoredUserAccounts(updated);
    createActivityLog(
      'user',
      'delete',
      'Hapus Akun Pengguna',
      `Penghapusan akun staf ${target?.name || targetId} (${target?.role.toUpperCase() || '-'}).`,
      targetId,
      target?.name || targetId,
      undefined,
      'danger'
    );
    persistAll({ users: updated });
    pushToGas('deleteUser', { id: targetId });
    showToast(`Akun pengguna ${target?.name || targetId} telah dihapus.`, 'info');
  };

  const handleSwitchUser = (usr: UserAccount) => {
    const normalizedTabs = normalizeAllowedModules(usr.allowedTabs, usr.role, true);
    setUserRole(usr.role);
    setCurrentUserId(usr.id);
    saveStoredUserRole(usr.role);

    const newSession: AuthSession = {
      userId: usr.id,
      userName: usr.name,
      username: usr.username,
      userRole: usr.role,
      email: usr.email,
      department: usr.department,
      loginTime: new Date().toLocaleTimeString(),
      isRemembered: true,
      allowedTabs: normalizedTabs
    };
    setAuthSession(newSession);
    saveStoredAuthSession(newSession);

    // Auto-route to permitted tab if current is not in user's active modules
    if (!isTabPermitted(usr.role, currentTab, normalizedTabs)) {
      setCurrentTab(normalizedTabs[0] || 'dashboard');
    }

    createActivityLog(
      'user',
      'login',
      'Ganti Sesi Akun Staf',
      `Pengguna beralih masuk ke profil: ${usr.name} (${usr.role.toUpperCase()}).`,
      usr.id,
      usr.name,
      { email: usr.email, role: usr.role },
      'info'
    );
    persistAll({ userRole: usr.role });
    showToast(`Masuk sebagai: ${usr.name} (${getRoleMeta(usr.role).title})`);
  };

  // Activity Log Specific Handlers (Fokus Hapus 1 Log yang Dipilih Saja)
  const handleDeleteActivityLog = (logId: string) => {
    const targetId = String(logId || '').trim();
    if (!targetId) return;
    const updated = activityLogs.filter(l => String(l.id).trim() !== targetId);
    setActivityLogs(updated);
    saveStoredActivityLogs(updated);
    pushToGas('deleteAuditLog', { id: targetId });
    showToast(`Catatan log audit (${targetId}) berhasil dihapus.`, 'info');
  };

  const handleAddManualAuditLog = (logInput: Omit<ActivityLog, 'id' | 'timestamp'> & { timestamp?: string }) => {
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    const timestamp = logInput.timestamp || `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

    const newLog: ActivityLog = {
      id: 'LOG-' + Date.now().toString().slice(-6),
      timestamp,
      ...logInput
    };

    const updated = [newLog, ...activityLogs];
    setActivityLogs(updated);
    saveStoredActivityLogs(updated);
    showToast('Catatan log audit operasional berhasil disimpan!');
  };

  // Manual Refresh / Full Sync Trigger (Always awaits active local writes, then pulls latest live data from Google Spreadsheet)
  const handleManualSync = async () => {
    const cfg = loadGoogleSheetsConfig();
    const activeUrl = (gasConfig.webAppUrl || cfg.webAppUrl || '').trim();
    if (!isRunningInGAS() && (!activeUrl || !activeUrl.startsWith('http'))) {
      if (userRole === 'owner' && (authSession?.userRole || userRole) === 'owner') {
        setIsDeployModalOpen(true);
      } else {
        showToast('Konfigurasi Apps Script hanya dapat diakses oleh Owner.', 'info');
      }
      return;
    }
    setIsSyncing(true);
    showToast('Menyegarkan & mengambil data terbaru langsung dari Google Spreadsheet...', 'info');
    try {
      // Ensure any pending local CRUD saves finish writing to Google Spreadsheet first
      await mutationQueueRef.current.catch(() => {});
      const ok = await pullFromGasRef.current(false, true);
      if (ok) {
        try {
          if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
            const bc = new BroadcastChannel('fleetops_realtime_sync');
            bc.postMessage({ type: 'DATA_UPDATED', timestamp: Date.now() });
            bc.close();
          }
        } catch {
          // ignore
        }
      }
    } catch {
      showToast('Gagal terhubung ke Apps Script. Periksa URL Web App.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  // ==========================================
  // VIEW RENDER LOGIC: AUTH GUARD
  // ==========================================

  // 1. If not logged in -> Show Login Portal
  if (!authSession) {
    return (
      <>
        <CenterCrudDialogHub />
        <LoginScreen
          users={users}
          onLoginSuccess={handleLoginSuccess}
          onShowNotification={showToast}
        />
      </>
    );
  }

  // 2. If screen locked -> Show Lock Screen
  if (isLocked) {
    return (
      <>
        <CenterCrudDialogHub />
        <LockScreen
          session={authSession}
          currentUser={currentUser}
          onUnlock={handleUnlockScreen}
          onLogout={handleLogout}
        />
      </>
    );
  }

  // Compute authoritative active modules from live Manajemen Pengguna user profile
  const activeAllowedTabs = currentUser
    ? normalizeAllowedModules(currentUser.allowedTabs, userRole, true)
    : normalizeAllowedModules(authSession?.allowedTabs, userRole, true);
  const effectiveAuthSession: AuthSession = {
    ...authSession,
    allowedTabs: activeAllowedTabs
  };

  // Check RBAC permission for current active tab
  const isCurrentTabAllowed = isTabPermitted(userRole, currentTab, activeAllowedTabs);

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans text-slate-900 selection:bg-blue-600 selection:text-white">
      {/* Global Centered Delete Confirmation & CRUD Notification Modal Hub */}
      <CenterCrudDialogHub />

      {/* Global Application Header */}
      <Header
        onOpenDeployModal={() => {
          if (userRole === 'owner' && (authSession?.userRole || userRole) === 'owner') {
            setDeployModalInitialTab('kode');
            setIsDeployModalOpen(true);
          }
        }}
        onOpenBackupModal={() => {
          if (userRole === 'owner' && (authSession?.userRole || userRole) === 'owner') {
            setDeployModalInitialTab('backup');
            setIsDeployModalOpen(true);
          }
        }}
        onOpenNotifConfig={() => setIsNotifConfigOpen(true)}
        onToggleNotifPanel={() => setIsNotifPanelOpen((prev) => !prev)}
        isNotifPanelOpen={isNotifPanelOpen}
        isConnected={gasConfig.isConnected}
        isSyncing={isSyncing}
        onTriggerSync={handleManualSync}
        activeNotifCount={activeNotifications.length}
        onToggleSidebar={() => setIsMobileSidebarOpen(true)}
        userRole={userRole}
        onChangeUserRole={handleRoleChange}
        onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
        authSession={effectiveAuthSession}
        currentUser={currentUser}
        onOpenProfile={() => setIsUserProfileModalOpen(true)}
        onLockScreen={handleLockScreen}
        onLogout={handleLogout}
      />

      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Sidebar & Mobile Drawer */}
        <Sidebar
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          userRole={userRole}
          onChangeUserRole={handleRoleChange}
          onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          authSession={effectiveAuthSession}
          onLogout={handleLogout}
          onLockScreen={handleLockScreen}
          onOpenProfile={() => setIsUserProfileModalOpen(true)}
        />

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-3 sm:p-6 lg:p-8 pb-24 lg:pb-8 bg-slate-50">
          <div className="max-w-7xl w-full min-w-0 mx-auto space-y-5 sm:space-y-6">
            {/* Collapsible Notification Center toggled by Header Bell (Alarm) Button */}
            {isNotifPanelOpen && (
              <NotificationCenterPanel
                notifications={activeNotifications}
                onNavigateTab={setCurrentTab}
                onOpenNotifConfig={() => setIsNotifConfigOpen(true)}
                onClose={() => setIsNotifPanelOpen(false)}
              />
            )}

            {/* RBAC Protected Fallback if Tab is forbidden for current role */}
            {!isCurrentTabAllowed ? (
              <div className="p-8 sm:p-12 bg-white rounded-3xl border border-slate-200 shadow-sm text-center max-w-2xl mx-auto space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                  <ShieldAlert className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xl font-bold text-slate-800">Akses Modul Dibatasi</h3>
                  <p className="text-sm text-slate-500">
                    Peran akun Anda saat ini (<strong>{getRoleMeta(userRole).title}</strong>) tidak memiliki otorisasi untuk mengakses modul ini.
                  </p>
                </div>
                <div className="flex justify-center gap-3 pt-2">
                  <button
                    onClick={() => setCurrentTab(activeAllowedTabs[0] || 'dashboard')}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm transition flex items-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali ke Modul Aktif</span>
                  </button>
                  <button
                    onClick={() => setIsRoleMatrixModalOpen(true)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center gap-1.5"
                  >
                    <Lock className="w-4 h-4 text-slate-500" />
                    <span>Lihat Matriks Hak Akses</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {currentTab === 'dashboard' && (
                  <DashboardOverview
                    vehicles={vehicles}
                    taxes={taxes}
                    fuelLogs={fuelLogs}
                    finances={finances}
                    timesheets={timesheets}
                    maintenance={maintenance}
                    accounts={accounts}
                    notifConfig={notifConfig}
                    activityLogs={activityLogs}
                    tripSheets={tripSheets}
                    equipmentList={equipmentList}
                    pocketFlows={pocketFlows}
                    onNavigateTab={setCurrentTab}
                    onSelectVehicleForDetail={setSelectedVehicleForDetail}
                    onOpenNotifConfig={() => setIsNotifConfigOpen(true)}
                  />
                )}

                {currentTab === 'vehicles' && (
                  <VehicleList
                    vehicles={vehicles}
                    userRole={userRole}
                    onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                    onAddVehicle={handleAddVehicle}
                    onUpdateVehicle={handleUpdateVehicle}
                    onDeleteVehicle={handleDeleteVehicle}
                    onSelectVehicleForDetail={setSelectedVehicleForDetail}
                    onSyncSpreadsheet={() => pullFromGasRef.current(false, true)}
                    isSyncing={isSyncing}
                  />
                )}

                {currentTab === 'tax' && (
                  <TaxManager
                    taxes={taxes}
                    vehicles={vehicles}
                    accounts={accounts}
                    userRole={userRole}
                    onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                    onAddTax={handleAddTax}
                    onUpdateTax={handleUpdateTax}
                    onDeleteTax={handleDeleteTax}
                    onPayTax={handlePayTax}
                  />
                )}

                {currentTab === 'fuel' && (
                  <FuelLogManager
                    fuelLogs={fuelLogs}
                    vehicles={vehicles}
                    drivers={drivers}
                    companyDeposits={companyDeposits}
                    userRole={userRole}
                    onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                    onAddFuelLog={handleAddFuelLog}
                    onUpdateFuelLog={handleUpdateFuelLog}
                    onDeleteFuelLog={handleDeleteFuelLog}
                  />
                )}

                {currentTab === 'finance' && (
                  <FinanceManager
                    finances={finances}
                    vehicles={vehicles}
                    accounts={accounts}
                    nonRentalCategories={nonRentalCategories}
                    paymentMethods={paymentMethods}
                    companyDeposits={companyDeposits}
                    equipmentList={equipmentList}
                    pocketFlows={pocketFlows}
                    drivers={drivers}
                    adminStaff={adminStaff}
                    initialSubTab="general_cash"
                    userRole={userRole}
                    onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                    onAddFinance={handleAddFinance}
                    onUpdateFinance={handleUpdateFinance}
                    onDeleteFinance={handleDeleteFinance}
                    onAddAccount={handleAddAccount}
                    onUpdateAccount={handleUpdateAccount}
                    onDeleteAccount={handleDeleteAccount}
                    onTransferBalance={handleTransferBalance}
                    onAddCompanyDeposit={handleAddCompanyDeposit}
                    onUpdateCompanyDeposit={handleUpdateCompanyDeposit}
                    onDeleteCompanyDeposit={handleDeleteCompanyDeposit}
                    onTopUpCompanyDeposit={handleTopUpCompanyDeposit}
                    onAddEquipment={handleAddEquipment}
                    onUpdateEquipment={handleUpdateEquipment}
                    onDeleteEquipment={handleDeleteEquipment}
                    onAddPocketFlow={handleAddPocketFlow}
                    onUpdatePocketFlow={handleUpdatePocketFlow}
                    onDeletePocketFlow={handleDeletePocketFlow}
                    onNavigateToMasterNonRental={() => setCurrentTab('master_non_rental')}
                    onNavigateToMasterPaymentMethods={() => setCurrentTab('master_payment_methods')}
                  />
                )}

                {currentTab === 'finance_pocket' && (
                  <div className="space-y-4">
                    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-slate-600">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                          Modul Terpisah &amp; Terintegrasi
                        </span>
                        <span>
                          Data <strong>Arus Kas Saku Driver</strong> tersimpan di modul mandiri &amp; otomatis terintegrasi dengan Buku Kas Operasional, Deposit Perusahaan, dan Trip Sheet.
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {isTabPermitted(userRole, 'tripsheet', activeAllowedTabs) && (
                          <button
                            onClick={() => setCurrentTab('tripsheet')}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold text-[11px] transition cursor-pointer"
                          >
                            Buka Trip Sheet
                          </button>
                        )}
                        {isTabPermitted(userRole, 'finance', activeAllowedTabs) && (
                          <button
                            onClick={() => setCurrentTab('finance')}
                            className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg font-semibold text-[11px] transition cursor-pointer"
                          >
                            Buka Buku Kas Operasional
                          </button>
                        )}
                      </div>
                    </div>
                    <DriverPocketMoneyManager
                      pocketFlows={pocketFlows}
                      vehicles={vehicles}
                      drivers={drivers}
                      adminStaff={adminStaff}
                      accounts={accounts}
                      companyDeposits={companyDeposits}
                      userRole={userRole}
                      onAddPocketFlow={handleAddPocketFlow}
                      onUpdatePocketFlow={handleUpdatePocketFlow}
                      onDeletePocketFlow={handleDeletePocketFlow}
                      onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                    />
                  </div>
                )}

                {currentTab === 'finance_equipment' && (
                  <div className="space-y-4">
                    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-slate-600">
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                          Modul Terpisah &amp; Terintegrasi
                        </span>
                        <span>
                          Data <strong>Arus Kas Peralatan Armada</strong> tersimpan di modul mandiri &amp; otomatis terintegrasi dengan Buku Kas Operasional, Deposit Perusahaan, dan Gudang.
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {isTabPermitted(userRole, 'sparepart_inventory', activeAllowedTabs) && (
                          <button
                            onClick={() => setCurrentTab('sparepart_inventory')}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold text-[11px] transition cursor-pointer"
                          >
                            Buka Inventory Sparepart
                          </button>
                        )}
                        {isTabPermitted(userRole, 'finance', activeAllowedTabs) && (
                          <button
                            onClick={() => setCurrentTab('finance')}
                            className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg font-semibold text-[11px] transition cursor-pointer"
                          >
                            Buka Buku Kas Operasional
                          </button>
                        )}
                      </div>
                    </div>
                    <EquipmentCashFlowManager
                      equipmentList={equipmentList}
                      vehicles={vehicles}
                      drivers={drivers}
                      adminStaff={adminStaff}
                      accounts={accounts}
                      userRole={userRole}
                      onAddEquipment={handleAddEquipment}
                      onUpdateEquipment={handleUpdateEquipment}
                      onDeleteEquipment={handleDeleteEquipment}
                      onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                    />
                  </div>
                )}

                {(currentTab === 'master_hub' ||
                  currentTab === 'master_payment_methods' ||
                  currentTab === 'master_company_accounts' ||
                  currentTab === 'master_service_types' ||
                  currentTab === 'master_sim_classes' ||
                  currentTab === 'master_non_rental' ||
                  currentTab === 'master_deposit_companies' ||
                  currentTab === 'master_vehicles' ||
                  currentTab === 'master_drivers' ||
                  currentTab === 'master_admin_staff' ||
                  currentTab === 'master_suppliers' ||
                  currentTab === 'master_expense_categories') && (
                  <MasterDataHub
                    initialSubTab={
                      currentTab === 'master_deposit_companies'
                        ? 'deposit_companies'
                        : currentTab === 'master_vehicles'
                        ? 'vehicles'
                        : currentTab === 'master_drivers'
                        ? 'drivers'
                        : currentTab === 'master_admin_staff'
                        ? 'admin_staff'
                        : currentTab === 'master_suppliers'
                        ? 'equipment_suppliers'
                        : currentTab === 'master_expense_categories'
                        ? 'expense_categories'
                        : currentTab === 'master_company_accounts'
                        ? 'company_accounts'
                        : currentTab === 'master_service_types'
                        ? 'service_types'
                        : currentTab === 'master_sim_classes'
                        ? 'sim_classes'
                        : currentTab === 'master_non_rental'
                        ? 'non_rental'
                        : currentTab === 'master_payment_methods'
                        ? 'payment_methods'
                        : 'deposit_companies'
                    }
                    paymentMethods={paymentMethods}
                    serviceTypes={serviceTypes}
                    simClasses={simClasses}
                    nonRentalCategories={nonRentalCategories}
                    accounts={accounts}
                    finances={finances}
                    companies={companyDeposits}
                    topUpHistory={depositTopUps}
                    depositRequests={depositRequests}
                    suppliers={suppliers}
                    expenseCategories={expenseCategories}
                    adminStaff={adminStaff}
                    vehicles={vehicles}
                    drivers={drivers}
                    userRole={userRole}
                    onAddPaymentMethod={handleAddPaymentMethod}
                    onUpdatePaymentMethod={handleUpdatePaymentMethod}
                    onDeletePaymentMethod={handleDeletePaymentMethod}
                    onAddAccount={handleAddAccount}
                    onUpdateAccount={handleUpdateAccount}
                    onDeleteAccount={handleDeleteAccount}
                    onAddServiceType={handleAddServiceType}
                    onUpdateServiceType={handleUpdateServiceType}
                    onDeleteServiceType={handleDeleteServiceType}
                    onAddSimClass={handleAddSimClass}
                    onUpdateSimClass={handleUpdateSimClass}
                    onDeleteSimClass={handleDeleteSimClass}
                    onAddNonRentalCategory={handleAddNonRentalCategory}
                    onUpdateNonRentalCategory={handleUpdateNonRentalCategory}
                    onDeleteNonRentalCategory={handleDeleteNonRentalCategory}
                    onAddCompany={handleAddCompanyDeposit}
                    onUpdateCompany={handleUpdateCompanyDeposit}
                    onDeleteCompany={handleDeleteCompanyDeposit}
                    onTopUpDeposit={handleTopUpDepositRecord}
                    onAddDepositRequest={handleAddDepositRequest}
                    onUpdateDepositRequest={handleUpdateDepositRequest}
                    onDeleteDepositRequest={handleDeleteDepositRequest}
                    onApproveDepositRequest={handleApproveDepositRequest}
                    onCompleteDepositRequest={handleCompleteDepositRequest}
                    onRejectDepositRequest={handleRejectDepositRequest}
                    onAddSupplier={handleAddSupplier}
                    onUpdateSupplier={handleUpdateSupplier}
                    onDeleteSupplier={handleDeleteSupplier}
                    onAddExpenseCategory={handleAddExpenseCategory}
                    onUpdateExpenseCategory={handleUpdateExpenseCategory}
                    onDeleteExpenseCategory={handleDeleteExpenseCategory}
                    onAddAdminStaff={handleAddAdminStaff}
                    onUpdateAdminStaff={handleUpdateAdminStaff}
                    onDeleteAdminStaff={handleDeleteAdminStaff}
                    onAddDriver={handleAddDriver}
                    onUpdateDriver={handleUpdateDriver}
                    onDeleteDriver={handleDeleteDriver}
                    onNavigateToVehicles={() => setCurrentTab('vehicles')}
                    onNavigateToDrivers={() => setCurrentTab('drivers')}
                    onOpenAddFinanceModal={() => {
                      setCurrentTab('finance');
                    }}
                    onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                  />
                )}

                {currentTab === 'timesheet' && (
                  <TimesheetManager
                    timesheets={timesheets}
                    vehicles={vehicles}
                    tripSheets={tripSheets}
                    drivers={drivers}
                    userRole={userRole}
                    onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                    onAddTimesheet={handleAddTimesheet}
                    onUpdateTimesheet={handleUpdateTimesheet}
                    onDeleteTimesheet={handleDeleteTimesheet}
                  />
                )}

                {currentTab === 'tripsheet' && (
                  <TripSheetManager
                    tripSheets={tripSheets}
                    vehicles={vehicles}
                    drivers={drivers}
                    accounts={accounts}
                    companyDeposits={companyDeposits}
                    userRole={userRole}
                    onAddTripSheet={handleAddTripSheet}
                    onUpdateTripSheet={handleUpdateTripSheet}
                    onDeleteTripSheet={handleDeleteTripSheet}
                    onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                    onQuickDisbursePocketMoney={() => {
                      setCurrentTab('finance_pocket');
                    }}
                  />
                )}

                {currentTab === 'maintenance' && (
                  <MaintenanceManager
                    maintenance={maintenance}
                    vehicles={vehicles}
                    drivers={drivers}
                    serviceTypes={serviceTypes}
                    sparepartInventory={sparepartInventory}
                    companyDeposits={companyDeposits}
                    userRole={userRole}
                    onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                    onNavigateToInventory={() => setCurrentTab('sparepart_inventory')}
                    onAddMaintenance={handleAddMaintenance}
                    onUpdateMaintenance={handleUpdateMaintenance}
                    onDeleteMaintenance={handleDeleteMaintenance}
                  />
                )}

                {currentTab === 'sparepart_inventory' && (
                  <SparepartInventoryManager
                    inventory={sparepartInventory}
                    movements={sparepartMovements}
                    vehicles={vehicles}
                    drivers={drivers}
                    suppliers={suppliers}
                    adminStaff={adminStaff}
                    userRole={userRole}
                    onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                    onAddSparepart={handleAddSparepartItem}
                    onUpdateSparepart={handleUpdateSparepartItem}
                    onDeleteSparepart={handleDeleteSparepartItem}
                    onRecordMovement={handleRecordSparepartMovement}
                    onDeleteMovement={handleDeleteSparepartMovement}
                  />
                )}

                {currentTab === 'drivers' && (
                  <DriverManager
                    drivers={drivers}
                    vehicles={vehicles}
                    simClasses={simClasses}
                    tripSheets={tripSheets}
                    pocketFlows={pocketFlows}
                    equipmentList={equipmentList}
                    userRole={userRole}
                    onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                    onAddDriver={handleAddDriver}
                    onUpdateDriver={handleUpdateDriver}
                    onDeleteDriver={handleDeleteDriver}
                  />
                )}

                {currentTab === 'reports' && (
                  <ReportsAnalytics
                    vehicles={vehicles}
                    taxes={taxes}
                    fuelLogs={fuelLogs}
                    finances={finances}
                    timesheets={timesheets}
                    maintenance={maintenance}
                    tripSheets={tripSheets}
                    equipmentList={equipmentList}
                    pocketFlows={pocketFlows}
                    companyDeposits={companyDeposits}
                    depositTopUps={depositTopUps}
                    depositRequests={depositRequests}
                    accounts={accounts}
                    suppliers={suppliers}
                    drivers={drivers}
                    adminStaff={adminStaff}
                  />
                )}

                {currentTab === 'users' && (
                  <UserManager
                    users={users}
                    currentUserRole={userRole}
                    currentUserId={currentUserId}
                    onAddUser={handleAddUserAccount}
                    onUpdateUser={handleUpdateUserAccount}
                    onDeleteUser={handleDeleteUserAccount}
                    onSwitchUser={handleSwitchUser}
                    onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                  />
                )}

                {(currentTab === 'activity_log' || currentTab === 'logs') && (
                  <ActivityLogManager
                    activityLogs={activityLogs}
                    userRole={userRole}
                    currentUserId={currentUserId}
                    users={users}
                    onDeleteLog={handleDeleteActivityLog}
                    onAddLog={handleAddManualAuditLog}
                    onOpenRoleMatrix={() => setIsRoleMatrixModalOpen(true)}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <BottomNav
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenMenu={() => setIsMobileSidebarOpen(true)}
        activeNotifCount={activeNotifications.length}
        userRole={userRole}
        allowedTabs={activeAllowedTabs}
      />

      {/* User Profile & Security Modal */}
      {isUserProfileModalOpen && authSession && (
        <UserProfileModal
          session={authSession}
          userAccount={currentUser}
          onClose={() => setIsUserProfileModalOpen(false)}
          onUpdateAccount={handleUpdateUserAccount}
          onShowToast={showToast}
        />
      )}

      {/* Vehicle Comprehensive History Modal */}
      {selectedVehicleForDetail && (
        <VehicleDetailModal
          vehicle={selectedVehicleForDetail}
          taxes={taxes}
          fuelLogs={fuelLogs}
          finances={finances}
          timesheets={timesheets}
          maintenance={maintenance}
          onClose={() => setSelectedVehicleForDetail(null)}
        />
      )}

      {/* Google Apps Script Deploy Modal - Strictly Restricted to Owner Role Only */}
      {userRole === 'owner' && (authSession?.userRole || userRole) === 'owner' && (
        <AppsScriptDeployModal
          isOpen={isDeployModalOpen}
          onClose={() => setIsDeployModalOpen(false)}
          userRole={userRole}
          initialTab={deployModalInitialTab}
          config={gasConfig}
          onSaveConfig={(cfg) => {
            setGasConfig(cfg);
            saveGoogleSheetsConfig(cfg);
            if (cfg.webAppUrl && cfg.webAppUrl.startsWith('http')) {
              pullFromGasRef.current(false, true);
            }
            showToast('Konfigurasi Google Apps Script tersimpan!');
          }}
          onRestoreFromCloud={(cloudData) => {
            applyCloudData(cloudData);
            showToast('Data berhasil disinkronkan dari Google Spreadsheet!');
          }}
          allAppData={{
            vehicles,
            taxes,
            fuelLogs,
            finances,
            pocketFlows,
            equipmentFlows: equipmentList,
            tripSheets,
            timesheets,
            maintenance,
            sparepartInventory,
            sparepartMovements,
            drivers,
            accounts,
            companyDeposits,
            adminStaff,
            suppliers,
            expenseCategories,
            paymentMethods,
            serviceTypes,
            simClasses,
            nonRentalCategories,
            depositTopUps,
            depositRequests,
            users,
            auditLogs: activityLogs.slice(0, 250)
          }}
        />
      )}

      {/* Notification Configuration Modal */}
      <NotificationConfigModal
        isOpen={isNotifConfigOpen}
        onClose={() => setIsNotifConfigOpen(false)}
        config={notifConfig}
        onSaveConfig={handleSaveNotificationConfig}
      />

      {/* Role Permissions & Matrix Modal */}
      <RolePermissionsModal
        isOpen={isRoleMatrixModalOpen}
        onClose={() => setIsRoleMatrixModalOpen(false)}
        currentRole={userRole}
        onSelectRole={handleRoleChange}
        users={users}
      />
    </div>
  );
}

export default App;
