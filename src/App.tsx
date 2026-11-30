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
  mergeLocalWithCloudArray
} from './utils/storage';
import { generateAppNotifications } from './utils/notificationEngine';
import { formatRupiah } from './utils/formatters';
import { isTabPermitted, getRoleMeta, normalizeAllowedModules, getDefaultModulesForRole } from './utils/permissions';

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
import { AppsScriptDeployModal } from './components/AppsScript/AppsScriptDeployModal';
import { NotificationConfigModal } from './components/Notifications/NotificationConfigModal';
import { NotificationCenterPanel } from './components/Notifications/NotificationCenterPanel';
import { RolePermissionsModal } from './components/Common/RolePermissionsModal';
import { CenterCrudDialogHub } from './components/Common/CenterCrudDialogHub';
import { showCenterCrudNotification } from './utils/dialogService';
import { ShieldAlert, ArrowLeft, Lock } from 'lucide-react';

export function App() {
  // Authentication & Session State
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [isUserProfileModalOpen, setIsUserProfileModalOpen] = useState<boolean>(false);

  // Navigation State
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // User Role & Account State
  const [userRole, setUserRole] = useState<UserRole>('owner');
  const [currentUserId, setCurrentUserId] = useState<string>('USR-001');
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
  const [isNotifConfigOpen, setIsNotifConfigOpen] = useState<boolean>(false);
  const [isNotifPanelOpen, setIsNotifPanelOpen] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const pendingMutationsRef = useRef<number>(0);
  const mutationVersionRef = useRef<number>(0);
  const lastAutoPushTimeRef = useRef<number>(0);

  const applyCloudData = (d: any) => {
    if (!d || typeof d !== 'object') return;
    const localCurrent = loadStoredData();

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

  // Real-time synchronization worker (Google Spreadsheet as Primary Clean Database)
  const pullFromGas = async (silent = true) => {
    // Prevent background polling from overwriting optimistic state while an edit/delete is in flight
    if (silent && pendingMutationsRef.current > 0) return;

    const cfg = loadGoogleSheetsConfig();
    const canSync = isRunningInGAS() || (cfg.webAppUrl && cfg.webAppUrl.startsWith('http'));
    if (!canSync) return;
    if (!silent) setIsSyncing(true);
    const pullStartVersion = mutationVersionRef.current;
    try {
      const res = await fetchAppDataFromGAS(cfg.webAppUrl);
      if (silent && (pendingMutationsRef.current > 0 || mutationVersionRef.current !== pullStartVersion)) {
        return;
      }

      if (res.success && res.data) {
        applyCloudData(res.data);
        if (!silent) showToast('Data disinkronkan real-time dari database utama Google Sheets!');
      }
    } catch {
      if (!silent) showToast('Koneksi sinkronisasi gagal.', 'error');
    } finally {
      if (!silent) setIsSyncing(false);
    }
  };

  const asArray = <T,>(val: unknown): T[] => (Array.isArray(val) ? (val as T[]) : []);

  // Initialize Data from Local Storage
  useEffect(() => {
    const initial = loadStoredData();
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
    setUserRole(initial.userRole || 'owner');
    setUsers(asArray(initial.users));
    setActivityLogs(asArray(initial.activityLogs));
    if (Array.isArray(initial.users) && initial.users.length > 0) {
      const activeUser = initial.users.find(u => u.role === initial.userRole) || initial.users[0];
      setCurrentUserId(activeUser.id);
    }
    if (initial.notifConfig && typeof initial.notifConfig === 'object' && !Array.isArray(initial.notifConfig)) {
      setNotifConfig(initial.notifConfig);
    }

    const cfg = loadGoogleSheetsConfig();
    setGasConfig(cfg);

    // Initial pull from GAS if configured or running natively inside GAS
    if (isRunningInGAS() || (cfg.webAppUrl && cfg.webAppUrl.startsWith('http'))) {
      pullFromGas(true);
    }

    // Mandatory Login Gate: Always require explicit login when the web address is accessed
    getStoredAuthSession();
    saveStoredAuthSession(null);
    setAuthSession(null);
    setIsLocked(false);
    saveStoredIsLocked(false);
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
  }, [users, currentUserId, userRole]);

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

    // 2. Window Visibility Change Listener (Lightweight cloud sync only when connected)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && gasConfig.webAppUrl && gasConfig.isConnected) {
        pullFromGas(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    // 3. Background Real-time Polling Interval (Only when connected, every 45s to save battery & bandwidth)
    const pollInterval =
      gasConfig.webAppUrl && gasConfig.isConnected
        ? setInterval(() => {
            pullFromGas(true);
          }, 45000)
        : null;

    return () => {
      if (channel) channel.close();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [gasConfig.webAppUrl, gasConfig.isConnected]);

  // Delta-optimized persistence: only serialize modified keys to localStorage (Anti-Lemot & Hemat Memori)
  const persistAll = (overrides: Partial<AppStoredData> = {}) => {
    const keys = Object.keys(overrides);
    if (keys.length > 0) {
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
    const activeUser = users.find(u => u.id === currentUserId) || {
      id: currentUserId || 'USR-CURRENT',
      name: userRole === 'owner' ? 'H. Hendra Wijaya' : userRole === 'admin1' ? 'Rina Anggraini, S.E.' : 'Budi Santoso, S.T.',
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

  // Push to Google Sheets if configured or running inside GAS
  const pushToGas = async (action: string, data: unknown) => {
    mutationVersionRef.current += 1;
    // Automatically track deleted or restored record IDs so local sync never resurrects deleted rows or drops active rows
    if (data && typeof data === 'object' && 'id' in (data as Record<string, unknown>)) {
      const recId = String((data as Record<string, unknown>).id || '').trim();
      if (recId) {
        if (action.toLowerCase().startsWith('delete')) {
          markRecordDeleted(recId);
        } else if (action.toLowerCase().startsWith('add') || action.toLowerCase().startsWith('update')) {
          unmarkRecordDeleted(recId);
        }
      }
    }
    const cfg = loadGoogleSheetsConfig();
    const targetUrl = (gasConfig.webAppUrl || cfg.webAppUrl || '').trim();
    if (!isRunningInGAS() && (!targetUrl || !targetUrl.startsWith('http'))) return;
    pendingMutationsRef.current += 1;
    try {
      await syncToGoogleAppsScript(targetUrl, action, data);
    } catch {
      // ignore
    } finally {
      setTimeout(() => {
        pendingMutationsRef.current = Math.max(0, pendingMutationsRef.current - 1);
      }, 2000);
    }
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

  // Current User Object
  const currentUser = users.find(u => u.id === currentUserId) || users.find(u => u.role === userRole) || users[0];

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

    let updatedAccounts = accounts;
    let selectedAccountName = 'Kas Utama Pool';
    const targetAccountId = accountId || accounts[0]?.id;
    if (targetAccountId) {
      updatedAccounts = accounts.map(a => {
        if (a.id === targetAccountId) {
          selectedAccountName = a.accountName;
          return { ...a, currentBalance: a.currentBalance - paidAmount };
        }
        return a;
      });
      setAccounts(updatedAccounts);
    }

    const newFinance: OperationalFinance = {
      id: 'FIN-' + Date.now().toString().slice(-4),
      date: paymentDate,
      vehicleId: tax.vehicleId || '',
      nopol: tax.nopol || '',
      driverName: 'Admin Pajak',
      category: tax.documentType.includes('KIR') ? 'Uji KIR Dishub' : 'Pajak STNK Tahunan',
      type: 'expense',
      amount: paidAmount,
      description: `Pembayaran ${tax.documentType || 'Pajak'} ${tax.nopol}`,
      paymentMethod: targetAccountId ? 'Transfer' : 'Cash',
      status: 'approved',
      accountId: targetAccountId || undefined,
      accountName: selectedAccountName,
      receiptProofUrl: proof
    };
    const updatedFinances = [newFinance, ...finances];
    setFinances(updatedFinances);

    createActivityLog(
      'tax',
      'status_change',
      'Pelunasan Pajak / KIR',
      `Pembayaran ${tax.documentType || 'Pajak'} unit ${tax.nopol} lunas sebesar ${formatRupiah(paidAmount)} melalui ${selectedAccountName}.`,
      taxId,
      tax.nopol,
      { amount: paidAmount, account: selectedAccountName, paymentDate },
      'success'
    );

    const updatedTaxObj = updatedTaxes.find(t => t.id === taxId);
    const updatedAccObj = targetAccountId ? updatedAccounts.find(a => a.id === targetAccountId) : undefined;
    persistAll({ taxes: updatedTaxes, finances: updatedFinances, accounts: updatedAccounts });
    pushToGas('payTax', {
      taxId,
      paymentDate,
      amount: paidAmount,
      updatedTax: updatedTaxObj,
      newFinance,
      updatedAccount: updatedAccObj
    });
    showToast(`Pajak ${tax.nopol} berhasil dibayarkan dan dicatat ke arus kas!`);
  };

  // --- Handlers: Fuel ---
  const handleAddFuelLog = (f: FuelLog) => {
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const updatedFuel = [f, ...fuelLogs];
    setFuelLogs(updatedFuel);

    // Update vehicle odometer if higher
    const updatedVehicles = vehicles.map(v => {
      if ((v.id === f.vehicleId || v.nopol === f.nopol) && f.odometer > v.currentOdometer) {
        return { ...v, currentOdometer: f.odometer };
      }
      return v;
    });
    setVehicles(updatedVehicles);

    // Match Dana Deposit Perusahaan Rekanan
    const veh = vehicles.find(v => v.id === f.vehicleId || v.nopol === f.nopol);
    const matchedDeposit =
      safeDeposits.find(d => (f.companyId && d.id === f.companyId) || (f.accountId && d.id === f.accountId)) ||
      safeDeposits.find(d => f.companyName && d.companyName.toLowerCase() === f.companyName.toLowerCase()) ||
      safeDeposits.find(d => veh?.ownerCompany && d.companyName.toLowerCase() === veh.ownerCompany.toLowerCase());

    let updatedCompanyDeposits = safeDeposits;
    let updatedDepObj: CompanyDeposit | undefined;
    if (matchedDeposit && f.totalCost > 0) {
      updatedCompanyDeposits = safeDeposits.map(dep => {
        if (dep.id === matchedDeposit.id) {
          const nextBal = (dep.currentBalance || 0) - f.totalCost;
          const nextDep: CompanyDeposit = {
            ...dep,
            currentBalance: nextBal,
            totalUsed: (dep.totalUsed || 0) + f.totalCost,
            status:
              nextBal <= 0
                ? 'depleted'
                : nextBal <= (dep.minimumBalanceWarning || 0)
                ? 'warning'
                : 'active'
          };
          updatedDepObj = nextDep;
          return nextDep;
        }
        return dep;
      });
      setCompanyDeposits(updatedCompanyDeposits);
      saveStoredCompanyDeposits(updatedCompanyDeposits);
    }

    let updatedAccounts = safeAccounts;
    let selectedAccountName = matchedDeposit
      ? `Deposit: ${matchedDeposit.companyName}`
      : 'Kas Operasional Solar';
    if (f.accountId && !matchedDeposit) {
      updatedAccounts = safeAccounts.map(a => {
        if (a.id === f.accountId) {
          selectedAccountName = a.accountName;
          return { ...a, currentBalance: a.currentBalance - f.totalCost };
        }
        return a;
      });
      setAccounts(updatedAccounts);
    }

    // Auto-create finance expense in Buku Kas Operasional
    const newFinance: OperationalFinance = {
      id: `FIN-BBM-${f.id}`,
      date: f.date,
      vehicleId: f.vehicleId,
      nopol: f.nopol,
      driverId: f.driverId,
      driverNip: f.driverNip,
      driverName: f.driverName,
      category: 'Biaya BBM / Solar',
      type: 'expense',
      companyId: matchedDeposit?.id || f.companyId,
      companyName: matchedDeposit?.companyName || f.companyName || veh?.ownerCompany,
      amount: f.totalCost,
      description: `BBM ${f.fuelType} ${f.volumeLiters} Liter @ ${formatRupiah(f.pricePerLiter)} - SPBU: ${f.fuelStation || 'Umum'}${matchedDeposit ? ` (Deposit: ${matchedDeposit.companyName})` : ''}`,
      paymentMethod: f.paymentMethod || (matchedDeposit ? 'Dana Deposit Perusahaan' : 'Cash / Uang Kas'),
      status: 'approved',
      receiptNumber: f.receiptNumber,
      receiptProofUrl: f.receiptProofUrl,
      accountId: matchedDeposit?.id || f.accountId,
      accountName: f.accountName || selectedAccountName
    };
    const updatedFinances = [newFinance, ...asArray<OperationalFinance>(finances).filter(fin => fin.id !== newFinance.id)];
    setFinances(updatedFinances);

    createActivityLog(
      'fuel',
      'create',
      'Input Pengisian BBM Solar',
      `Pengisian solar ${f.nopol} oleh supir ${f.driverName} sebanyak ${f.volumeLiters}L (${formatRupiah(f.totalCost)}, Odo: ${f.odometer.toLocaleString()} KM)${matchedDeposit ? ` - Potong Deposit: ${matchedDeposit.companyName}` : ''}.`,
      f.id,
      f.nopol,
      { volumeLiters: f.volumeLiters, totalCost: f.totalCost, odo: f.odometer, kmPerLiter: f.calculatedKmPerLiter, company: matchedDeposit?.companyName },
      'success'
    );

    persistAll({
      vehicles: updatedVehicles,
      fuelLogs: updatedFuel,
      finances: updatedFinances,
      accounts: updatedAccounts,
      companyDeposits: updatedCompanyDeposits
    });
    pushToGas('addFuelLog', f);
    pushToGas('addFinance', newFinance);
    if (updatedDepObj) pushToGas('updateCompanyDeposit', updatedDepObj);
    const updatedVeh = updatedVehicles.find(v => v.id === f.vehicleId || v.nopol === f.nopol);
    if (updatedVeh) pushToGas('updateVehicle', updatedVeh);
    if (f.accountId && !matchedDeposit) {
      const updatedAcc = updatedAccounts.find(a => a.id === f.accountId);
      if (updatedAcc) pushToGas('updateAccount', updatedAcc);
    }
    showToast(`Pengisian BBM solar ${f.nopol} (${f.volumeLiters}L) tersimpan, Dana Deposit ${matchedDeposit?.companyName || ''} terpotong & Buku Kas Operasional terupdate!`);
  };

  const handleUpdateFuelLog = (f: FuelLog) => {
    if (!f?.id) return;
    const targetId = String(f.id).trim();
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const oldLog = fuelLogs.find(item => String(item.id).trim() === targetId);
    const updated = fuelLogs.map(item => (String(item.id).trim() === targetId ? f : item));
    setFuelLogs(updated);

    const veh = vehicles.find(v => v.id === f.vehicleId || v.nopol === f.nopol);
    const oldVeh = oldLog ? vehicles.find(v => v.id === oldLog.vehicleId || v.nopol === oldLog.nopol) : undefined;
    const oldDep = oldLog
      ? safeDeposits.find(d => (oldLog.companyId && d.id === oldLog.companyId) || (oldLog.accountId && d.id === oldLog.accountId)) ||
        safeDeposits.find(d => oldLog.companyName && d.companyName.toLowerCase() === oldLog.companyName.toLowerCase()) ||
        safeDeposits.find(d => oldVeh?.ownerCompany && d.companyName.toLowerCase() === oldVeh.ownerCompany.toLowerCase())
      : undefined;
    const newDep =
      safeDeposits.find(d => (f.companyId && d.id === f.companyId) || (f.accountId && d.id === f.accountId)) ||
      safeDeposits.find(d => f.companyName && d.companyName.toLowerCase() === f.companyName.toLowerCase()) ||
      safeDeposits.find(d => veh?.ownerCompany && d.companyName.toLowerCase() === veh.ownerCompany.toLowerCase());

    let updatedCompanyDeposits = safeDeposits;
    if (oldDep || newDep) {
      updatedCompanyDeposits = safeDeposits.map(dep => {
        let bal = dep.currentBalance || 0;
        let used = dep.totalUsed || 0;
        let changed = false;
        if (oldDep && dep.id === oldDep.id && oldLog) {
          bal += oldLog.totalCost || 0;
          used = Math.max(0, used - (oldLog.totalCost || 0));
          changed = true;
        }
        if (newDep && dep.id === newDep.id) {
          bal -= f.totalCost || 0;
          used += f.totalCost || 0;
          changed = true;
        }
        if (!changed) return dep;
        const nextDep: CompanyDeposit = {
          ...dep,
          currentBalance: bal,
          totalUsed: used,
          status:
            bal <= 0
              ? 'depleted'
              : bal <= (dep.minimumBalanceWarning || 0)
              ? 'warning'
              : 'active'
        };
        pushToGas('updateCompanyDeposit', nextDep);
        return nextDep;
      });
      setCompanyDeposits(updatedCompanyDeposits);
      saveStoredCompanyDeposits(updatedCompanyDeposits);
    }

    // Update linked finance record in Buku Kas Operasional
    const linkedFinanceId = `FIN-BBM-${targetId}`;
    const linkedFinance: OperationalFinance = {
      id: linkedFinanceId,
      date: f.date,
      vehicleId: f.vehicleId,
      nopol: f.nopol,
      driverId: f.driverId,
      driverNip: f.driverNip,
      driverName: f.driverName,
      category: 'Biaya BBM / Solar',
      type: 'expense',
      companyId: newDep?.id || f.companyId,
      companyName: newDep?.companyName || f.companyName || veh?.ownerCompany,
      amount: f.totalCost,
      description: `BBM ${f.fuelType} ${f.volumeLiters} Liter @ ${formatRupiah(f.pricePerLiter)} - SPBU: ${f.fuelStation || 'Umum'}${newDep ? ` (Deposit: ${newDep.companyName})` : ''}`,
      paymentMethod: f.paymentMethod || 'Dana Deposit Perusahaan',
      status: 'approved',
      receiptNumber: f.receiptNumber,
      receiptProofUrl: f.receiptProofUrl,
      accountId: newDep?.id || f.accountId,
      accountName: newDep ? `Deposit: ${newDep.companyName}` : f.accountName || 'Kas Operasional Solar'
    };
    const existingFin = asArray<OperationalFinance>(finances).some(fin => fin.id === linkedFinanceId);
    const updatedFinances = existingFin
      ? asArray<OperationalFinance>(finances).map(fin => (fin.id === linkedFinanceId ? linkedFinance : fin))
      : [linkedFinance, ...asArray<OperationalFinance>(finances)];
    setFinances(updatedFinances);

    createActivityLog(
      'fuel',
      'update',
      'Ubah Data Pengisian Solar',
      `Pembaruan log BBM unit ${f.nopol} (${f.volumeLiters}L, ${formatRupiah(f.totalCost)}).`,
      f.id,
      f.nopol,
      undefined,
      'primary'
    );
    persistAll({ fuelLogs: updated, finances: updatedFinances, companyDeposits: updatedCompanyDeposits });
    pushToGas('updateFuelLog', f);
    pushToGas(existingFin ? 'updateFinance' : 'addFinance', linkedFinance);
    showToast(`Log BBM solar ${f.nopol} & Buku Kas Operasional berhasil diperbarui!`);
  };

  const handleDeleteFuelLog = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const target = fuelLogs.find(f => String(f.id).trim() === targetId);
    const updated = fuelLogs.filter(f => String(f.id).trim() !== targetId);
    setFuelLogs(updated);

    let updatedCompanyDeposits = safeDeposits;
    if (target && target.totalCost > 0) {
      const veh = vehicles.find(v => v.id === target.vehicleId || v.nopol === target.nopol);
      const matchedDep =
        safeDeposits.find(d => (target.companyId && d.id === target.companyId) || (target.accountId && d.id === target.accountId)) ||
        safeDeposits.find(d => target.companyName && d.companyName.toLowerCase() === target.companyName.toLowerCase()) ||
        safeDeposits.find(d => veh?.ownerCompany && d.companyName.toLowerCase() === veh.ownerCompany.toLowerCase());

      if (matchedDep) {
        updatedCompanyDeposits = safeDeposits.map(dep => {
          if (dep.id === matchedDep.id) {
            const nextBal = (dep.currentBalance || 0) + target.totalCost;
            const nextDep: CompanyDeposit = {
              ...dep,
              currentBalance: nextBal,
              totalUsed: Math.max(0, (dep.totalUsed || 0) - target.totalCost),
              status: nextBal <= (dep.minimumBalanceWarning || 0) ? 'warning' : 'active'
            };
            pushToGas('updateCompanyDeposit', nextDep);
            return nextDep;
          }
          return dep;
        });
        setCompanyDeposits(updatedCompanyDeposits);
        saveStoredCompanyDeposits(updatedCompanyDeposits);
      }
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
      `Penghapusan log pengisian solar unit ${target?.nopol || targetId} & pengembalian saldo deposit.`,
      targetId,
      target?.nopol || targetId,
      undefined,
      'danger'
    );
    persistAll({ fuelLogs: updated, finances: updatedFinances, companyDeposits: updatedCompanyDeposits });
    pushToGas('deleteFuelLog', { id: targetId });
    pushToGas('deleteFinance', { id: linkedFinanceId });
    showToast(`Log BBM ${target?.nopol || targetId} dihapus & saldo deposit dikembalikan`, 'info');
  };

  // --- Handlers: Finance ---
  const handleAddFinance = (fin: OperationalFinance) => {
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const updatedFinances = [fin, ...finances];
    setFinances(updatedFinances);

    let updatedAccounts = safeAccounts;
    if (fin.accountId) {
      updatedAccounts = safeAccounts.map(a => {
        if (a.id === fin.accountId) {
          const delta = fin.type === 'income' ? fin.amount : -fin.amount;
          return { ...a, currentBalance: a.currentBalance + delta };
        }
        return a;
      });
      setAccounts(updatedAccounts);
    }

    // Auto-deduct or credit Corporate Deposit balance if assigned to a company or company account
    let updatedDeposits = safeDeposits;
    const matchedAccount = safeAccounts.find(a => a.id === fin.accountId);
    const targetCompId = fin.companyId || matchedAccount?.companyId;
    const targetCompName = fin.companyName || matchedAccount?.companyName;

    if (targetCompId || targetCompName) {
      updatedDeposits = safeDeposits.map(c => {
        if ((targetCompId && c.id === targetCompId) || (targetCompName && c.companyName.toLowerCase() === targetCompName.toLowerCase())) {
          if (fin.type === 'expense') {
            return {
              ...c,
              currentBalance: c.currentBalance - fin.amount,
              totalUsed: (c.totalUsed || 0) + fin.amount
            };
          } else if (fin.type === 'income') {
            return {
              ...c,
              currentBalance: c.currentBalance + fin.amount,
              totalTopUp: (c.totalTopUp || 0) + fin.amount
            };
          }
        }
        return c;
      });
      setCompanyDeposits(updatedDeposits);
      saveStoredCompanyDeposits(updatedDeposits);
    }

    createActivityLog(
      'finance',
      'create',
      fin.type === 'income' ? 'Pemasukan Kas Baru' : 'Pengeluaran Kas Baru',
      `Pencatatan ${fin.type === 'income' ? 'pemasukan' : 'pengeluaran'} [${fin.category}] sebesar ${formatRupiah(fin.amount)} (${fin.description})${fin.companyName ? ` - Beban Deposit: ${fin.companyName}` : ''}${fin.receiptProofUrl ? ' (Bukti Nota Terlampir)' : ''}.`,
      fin.id,
      fin.nopol || fin.category,
      { type: fin.type, amount: fin.amount, category: fin.category, account: fin.accountName, company: fin.companyName, hasReceipt: Boolean(fin.receiptProofUrl) },
      fin.type === 'income' ? 'success' : 'warning'
    );

    persistAll({ finances: updatedFinances, accounts: updatedAccounts, companyDeposits: updatedDeposits });
    pushToGas('addFinance', fin);
    showToast(`Transaksi ${fin.category} (${formatRupiah(fin.amount)}) berhasil dicatat!`);
  };

  const handleUpdateFinance = (fin: OperationalFinance) => {
    if (!fin?.id) return;
    const targetId = String(fin.id).trim();
    const updated = finances.map(item => (String(item.id).trim() === targetId ? fin : item));
    setFinances(updated);
    createActivityLog(
      'finance',
      'update',
      'Ubah Transaksi Kas',
      `Pembaruan catatan transaksi ${fin.category} (${formatRupiah(fin.amount)}).`,
      fin.id,
      fin.category,
      undefined,
      'primary'
    );
    persistAll({ finances: updated });
    pushToGas('updateFinance', fin);
    showToast(`Data transaksi ${fin.category} berhasil diperbarui!`);
  };

  const handleDeleteFinance = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const target = finances.find(f => String(f.id).trim() === targetId);
    const updated = finances.filter(f => String(f.id).trim() !== targetId);
    setFinances(updated);

    // Revert account balance
    let updatedAccounts = safeAccounts;
    if (target?.accountId && target.amount > 0) {
      updatedAccounts = safeAccounts.map(a => {
        if (a.id === target.accountId) {
          const delta = target.type === 'income' ? -target.amount : target.amount;
          return { ...a, currentBalance: a.currentBalance + delta };
        }
        return a;
      });
      setAccounts(updatedAccounts);
    }

    // Refund corporate deposit if expense or income is removed
    let updatedDeposits = safeDeposits;
    const matchedAccount = safeAccounts.find(a => a.id === target?.accountId);
    const targetCompId = target?.companyId || matchedAccount?.companyId;
    const targetCompName = target?.companyName || matchedAccount?.companyName;

    if (targetCompId || targetCompName) {
      updatedDeposits = safeDeposits.map(c => {
        if ((targetCompId && c.id === targetCompId) || (targetCompName && c.companyName.toLowerCase() === targetCompName.toLowerCase())) {
          if (target?.type === 'expense') {
            return {
              ...c,
              currentBalance: c.currentBalance + target.amount,
              totalUsed: Math.max(0, (c.totalUsed || 0) - target.amount)
            };
          } else if (target?.type === 'income') {
            return {
              ...c,
              currentBalance: c.currentBalance - target.amount,
              totalTopUp: Math.max(0, (c.totalTopUp || 0) - target.amount)
            };
          }
        }
        return c;
      });
      setCompanyDeposits(updatedDeposits);
      saveStoredCompanyDeposits(updatedDeposits);
    }

    createActivityLog(
      'finance',
      'delete',
      'Hapus Transaksi Keuangan',
      `Penghapusan catatan transaksi ${target?.category || ''} sebesar ${formatRupiah(target?.amount || 0)}.`,
      targetId,
      target?.category || targetId,
      undefined,
      'danger'
    );
    persistAll({ finances: updated, accounts: updatedAccounts, companyDeposits: updatedDeposits });
    pushToGas('deleteFinance', { id: targetId });
    showToast(`Transaksi ${target?.category || targetId} dihapus`, 'info');
  };

  // --- Handlers: Corporate Client Deposits ---
  const handleAddCompanyDeposit = (dep: CompanyDeposit) => {
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const updated = [dep, ...safeDeposits];
    setCompanyDeposits(updated);
    createActivityLog(
      'finance',
      'create',
      'Tambah Rekanan Deposit Baru',
      `Pendaftaran rekanan klien deposit baru: ${dep.companyName} (${dep.companyCode}) dengan saldo awal ${formatRupiah(dep.initialDeposit)}.`,
      dep.id,
      dep.companyName,
      { initialDeposit: dep.initialDeposit, pic: dep.picName },
      'success'
    );
    persistAll({ companyDeposits: updated });
    pushToGas('addCompanyDeposit', dep);
    showToast(`Perusahaan rekanan ${dep.companyName} berhasil didaftarkan!`);
  };

  const handleUpdateCompanyDeposit = (dep: CompanyDeposit) => {
    if (!dep?.id) return;
    const targetId = String(dep.id).trim();
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const updated = safeDeposits.map(c => (String(c.id).trim() === targetId ? dep : c));
    setCompanyDeposits(updated);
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
    const updatedDeposits = safeDeposits.map(c => {
      if (c.id === companyId) {
        return {
          ...c,
          currentBalance: c.currentBalance + amount,
          totalTopUp: c.totalTopUp + amount,
          lastTopUpDate: new Date().toISOString().slice(0, 10)
        };
      }
      return c;
    });
    setCompanyDeposits(updatedDeposits);

    let selectedAccName = 'Kasir Utama Pool';
    const updatedAccounts = safeAccounts.map(a => {
      if (a.id === accountId) {
        selectedAccName = a.accountName;
        return { ...a, currentBalance: a.currentBalance + amount };
      }
      return a;
    });
    setAccounts(updatedAccounts);

    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

    // Auto-create top-up income transaction
    const topUpTx: OperationalFinance = {
      id: 'TOPUP-' + Date.now().toString().slice(-4),
      date: new Date().toISOString().slice(0, 10),
      vehicleId: 'POOL-GENERAL',
      nopol: 'KAS OPERASIONAL POOL',
      driverName: targetComp?.picName || 'PIC Rekanan',
      category: 'Top-Up Saldo Deposit Rekanan',
      type: 'income',
      incomeSourceType: 'deposit_topup',
      companyId,
      companyName: targetComp?.companyName,
      customerOrPayer: targetComp?.companyName,
      amount,
      tripCode: 'DEP-' + Date.now().toString().slice(-6),
      description: notes || `Top-up dana cadangan deposit operasional ${targetComp?.companyName}`,
      paymentMethod,
      status: 'approved',
      receiptNumber: 'SETOR-' + Date.now().toString().slice(-5),
      accountId,
      accountName: selectedAccName,
      receiptProofUrl,
      isReceiptVerified: true,
      receiptVerifiedBy: `Auditor (${userRole.toUpperCase()})`,
      receiptVerifiedAt: timestamp
    };
    const updatedFinances = [topUpTx, ...finances];
    setFinances(updatedFinances);

    createActivityLog(
      'finance',
      'create',
      'Top-Up Deposit Perusahaan',
      `Penerimaan dana top-up deposit ${targetComp?.companyName} sebesar ${formatRupiah(amount)} via ${paymentMethod} masuk ke ${selectedAccName}.`,
      topUpTx.id,
      targetComp?.companyName || 'Deposit Rekanan',
      { amount, company: targetComp?.companyName, account: selectedAccName },
      'success'
    );

    const updatedDepObj = updatedDeposits.find(c => c.id === companyId);
    const updatedAccObj = updatedAccounts.find(a => a.id === accountId);
    persistAll({ finances: updatedFinances, accounts: updatedAccounts, companyDeposits: updatedDeposits });
    pushToGas('topUpCompanyDeposit', {
      companyId,
      amount,
      paymentMethod,
      accountId,
      notes,
      updatedDeposit: updatedDepObj,
      topUpTx,
      updatedAccount: updatedAccObj
    });
    showToast(`Top-Up ${formatRupiah(amount)} untuk ${targetComp?.companyName} berhasil diproses!`);
  };

  // --- Handlers: Accounts (Kas & Bank) ---
  const handleAddAccount = (acc: FinancialAccount) => {
    const updatedAcc = [acc, ...accounts];
    setAccounts(updatedAcc);
    createActivityLog(
      'finance',
      'create',
      'Tambah Rekening Kas/Bank',
      `Pembuatan master rekening baru: ${acc.accountName} (Saldo awal: ${formatRupiah(acc.currentBalance)}).`,
      acc.id,
      acc.accountName,
      { balance: acc.currentBalance, type: acc.accountType },
      'success'
    );
    persistAll({ accounts: updatedAcc });
    pushToGas('addAccount', acc);
    showToast(`Akun rekening ${acc.accountName} berhasil ditambahkan!`);
  };

  const handleUpdateAccount = (acc: FinancialAccount) => {
    if (!acc?.id) return;
    const targetId = String(acc.id).trim();
    const updatedAcc = accounts.map(a => (String(a.id).trim() === targetId ? acc : a));
    setAccounts(updatedAcc);
    createActivityLog(
      'finance',
      'update',
      'Ubah Data Rekening',
      `Pembaruan informasi rekening pembukuan ${acc.accountName}.`,
      acc.id,
      acc.accountName,
      undefined,
      'primary'
    );
    persistAll({ accounts: updatedAcc });
    pushToGas('updateAccount', acc);
    showToast(`Akun rekening ${acc.accountName} berhasil diperbarui!`);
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
      'Hapus Rekening Kas/Bank',
      `Penghapusan akun rekening pembukuan ${target?.accountName || targetId}.`,
      targetId,
      target?.accountName || targetId,
      undefined,
      'danger'
    );
    persistAll({ accounts: updatedAcc });
    pushToGas('deleteAccount', { id: targetId });
    showToast('Akun kas/bank berhasil dihapus', 'info');
  };

  const handleTransferBalance = (fromAccId: string, toAccId: string, amount: number, notes: string) => {
    const fromAcc = accounts.find(a => a.id === fromAccId);
    const toAcc = accounts.find(a => a.id === toAccId);

    const updatedAcc = accounts.map(a => {
      if (a.id === fromAccId) return { ...a, currentBalance: a.currentBalance - amount };
      if (a.id === toAccId) return { ...a, currentBalance: a.currentBalance + amount };
      return a;
    });
    setAccounts(updatedAcc);

    // Catat mutasi kas
    const transferTx: OperationalFinance = {
      id: 'FIN-TRF-' + Date.now().toString().slice(-4),
      date: new Date().toISOString().split('T')[0],
      vehicleId: '',
      nopol: '-',
      driverName: 'Kasir / Finance',
      category: 'Lain-lain',
      type: 'expense',
      amount: amount,
      description: `Mutasi Saldo: ${fromAcc?.accountName || fromAccId} -> ${toAcc?.accountName || toAccId} (${notes})`,
      paymentMethod: 'Transfer',
      status: 'approved',
      accountId: fromAccId,
      accountName: fromAcc?.accountName
    };
    const updatedFin = [transferTx, ...finances];
    setFinances(updatedFin);

    createActivityLog(
      'finance',
      'transfer',
      'Mutasi Saldo Kas / Bank',
      `Transfer saldo ${formatRupiah(amount)} dari ${fromAcc?.accountName || fromAccId} ke ${toAcc?.accountName || toAccId} (${notes}).`,
      fromAccId,
      `${fromAcc?.accountName || fromAccId} -> ${toAcc?.accountName || toAccId}`,
      { from: fromAcc?.accountName, to: toAcc?.accountName, amount, notes },
      'primary'
    );

    persistAll({ finances: updatedFin, accounts: updatedAcc });
    pushToGas('transferBalance', { fromAccountId: fromAccId, toAccountId: toAccId, amount, notes });
    showToast(`Transfer Rp ${amount.toLocaleString()} dari ${fromAcc?.accountName} ke ${toAcc?.accountName} berhasil!`);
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
    const updatedTopUps = [rec, ...depositTopUps];
    setDepositTopUps(updatedTopUps);
    saveStoredDepositTopUpHistory(updatedTopUps);

    // Update Company Deposit balance
    let updatedCompanyObj: CompanyDeposit | undefined;
    const updatedCompanies = safeDeposits.map(c => {
      if (c.id === rec.companyId) {
        const newBal = (c.currentBalance || 0) + rec.amount;
        const nextComp = {
          ...c,
          currentBalance: newBal,
          totalTopUp: (c.totalTopUp || 0) + rec.amount,
          lastTopUpDate: rec.date,
          status: (newBal > (c.minimumBalanceWarning || 0) ? 'active' : c.status) as any
        };
        updatedCompanyObj = nextComp;
        return nextComp;
      }
      return c;
    });
    setCompanyDeposits(updatedCompanies);
    saveStoredCompanyDeposits(updatedCompanies);

    // Update Bank Account balance if bankAccountId is provided
    let updatedAccounts = safeAccounts;
    let updatedAccountObj: FinancialAccount | undefined;
    if (rec.bankAccountId) {
      updatedAccounts = safeAccounts.map(a => {
        if (a.id === rec.bankAccountId) {
          const nextAcc = { ...a, currentBalance: a.currentBalance + rec.amount };
          updatedAccountObj = nextAcc;
          return nextAcc;
        }
        return a;
      });
      setAccounts(updatedAccounts);
    }

    createActivityLog(
      'finance',
      'pay',
      'Penerimaan Top-Up Deposit Perusahaan',
      `Penerimaan deposit dana masuk dari ${rec.companyName} sebesar ${formatRupiah(rec.amount)} (No. Bukti Transfer: ${rec.transferProofNumber}).`,
      rec.id,
      rec.companyName,
      { amount: rec.amount, proofNumber: rec.transferProofNumber, bank: rec.bankAccountName },
      'success'
    );

    persistAll({
      accounts: updatedAccounts,
      companyDeposits: updatedCompanies,
      depositTopUps: updatedTopUps
    });
    pushToGas('addDepositTopUp', rec);
    pushMasterBackupToGas('depositTopUps', updatedTopUps);
    if (updatedCompanyObj) pushToGas('updateCompanyDeposit', updatedCompanyObj);
    if (updatedAccountObj) pushToGas('updateAccount', updatedAccountObj);
    showToast(`Top-up deposit ${rec.companyName} (${formatRupiah(rec.amount)}) berhasil dicatat!`);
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

    // 2. Create Top-Up Record
    const acc = safeAccounts.find(a => a.id === req.targetAccountId) || safeAccounts[0];
    const topUpRecord: DepositTopUpRecord = {
      id: 'TOP-REQ-' + Date.now().toString().slice(-6),
      companyId: req.companyId,
      companyName: req.companyName,
      date: new Date().toISOString().slice(0, 10),
      amount: req.amount,
      transferProofNumber: transferProofNumber || 'TRF-' + Date.now().toString().slice(-4),
      bankAccountId: acc?.id || '',
      bankAccountName: acc?.accountName || 'Bank BCA',
      paymentMethod: paymentMethod || 'Transfer Bank BCA',
      receiptProofUrl: receiptProofUrl || req.attachmentUrl,
      notes: `Realisasi pengajuan deposit ${req.requestNumber} - ${req.purpose}`,
      createdAt: new Date().toISOString().slice(0, 10)
    };
    const updatedTopUps = [topUpRecord, ...depositTopUps];
    setDepositTopUps(updatedTopUps);
    saveStoredDepositTopUpHistory(updatedTopUps);

    // 3. Credit Company Deposit balance
    let updatedCompanyObj: CompanyDeposit | undefined;
    const updatedCompanies = safeDeposits.map(c => {
      if (c.id === req.companyId) {
        const newBal = (c.currentBalance || 0) + req.amount;
        const nextComp = {
          ...c,
          currentBalance: newBal,
          totalTopUp: (c.totalTopUp || 0) + req.amount,
          lastTopUpDate: new Date().toISOString().slice(0, 10),
          status: (newBal > (c.minimumBalanceWarning || 0) ? 'active' : c.status) as any
        };
        updatedCompanyObj = nextComp;
        return nextComp;
      }
      return c;
    });
    setCompanyDeposits(updatedCompanies);
    saveStoredCompanyDeposits(updatedCompanies);

    // 4. Credit Financial Account balance
    let updatedAccounts = safeAccounts;
    let updatedAccountObj: FinancialAccount | undefined;
    if (acc) {
      updatedAccounts = safeAccounts.map(a => {
        if (a.id === acc.id) {
          const nextAcc = { ...a, currentBalance: a.currentBalance + req.amount };
          updatedAccountObj = nextAcc;
          return nextAcc;
        }
        return a;
      });
      setAccounts(updatedAccounts);
    }

    createActivityLog(
      'finance',
      'pay',
      'Realisasi Pengajuan Deposit Masuk',
      `Realisasi transfer dana pengajuan ${req.requestNumber} dari ${req.companyName} sebesar ${formatRupiah(req.amount)} telah masuk ke rekening ${acc?.accountName || 'Kas'} dan menambah saldo deposit.`,
      req.id,
      req.companyName,
      { amount: req.amount, proofNumber: transferProofNumber, account: acc?.accountName },
      'success'
    );

    persistAll({
      accounts: updatedAccounts,
      companyDeposits: updatedCompanies,
      depositTopUps: updatedTopUps,
      depositRequests: updatedRequests
    });
    if (completedReqObj) pushToGas('updateDepositRequest', completedReqObj);
    pushToGas('addDepositTopUp', topUpRecord);
    if (updatedCompanyObj) pushToGas('updateCompanyDeposit', updatedCompanyObj);
    if (updatedAccountObj) pushToGas('updateAccount', updatedAccountObj);
    pushMasterBackupToGas('depositRequests', updatedRequests);
    pushMasterBackupToGas('depositTopUps', updatedTopUps);
    showToast(`Pengajuan ${req.requestNumber} berhasil direalisasikan! Saldo deposit ${req.companyName} bertambah ${formatRupiah(req.amount)}.`);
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
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const updatedTripSheets = [ts, ...tripSheets];
    setTripSheets(updatedTripSheets);
    saveStoredTripSheets(updatedTripSheets);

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

    // Match Dana Deposit Perusahaan Rekanan
    const veh = vehicles.find(v => v.id === ts.vehicleId || v.nopol === ts.nopol);
    const matchedDeposit =
      safeDeposits.find(d => (ts.companyId && d.id === ts.companyId) || (ts.pocketAccountId && d.id === ts.pocketAccountId)) ||
      safeDeposits.find(d => ts.companyName && d.companyName.toLowerCase() === ts.companyName.toLowerCase()) ||
      safeDeposits.find(d => ts.ownerCompany && d.companyName.toLowerCase() === ts.ownerCompany.toLowerCase()) ||
      safeDeposits.find(d => veh?.ownerCompany && d.companyName.toLowerCase() === veh.ownerCompany.toLowerCase()) ||
      safeDeposits.find(d => ts.clientCompany && d.companyName.toLowerCase() === ts.clientCompany.toLowerCase());

    let updatedCompanyDeposits = safeDeposits;
    let updatedDepObj: CompanyDeposit | undefined;
    if (matchedDeposit && ts.totalPocketDisbursed > 0 && ts.pocketSettlementStatus !== 'pending') {
      updatedCompanyDeposits = safeDeposits.map(dep => {
        if (dep.id === matchedDeposit.id) {
          const nextBal = (dep.currentBalance || 0) - ts.totalPocketDisbursed;
          const nextDep: CompanyDeposit = {
            ...dep,
            currentBalance: nextBal,
            totalUsed: (dep.totalUsed || 0) + ts.totalPocketDisbursed,
            status:
              nextBal <= 0
                ? 'depleted'
                : nextBal <= (dep.minimumBalanceWarning || 0)
                ? 'warning'
                : 'active'
          };
          updatedDepObj = nextDep;
          return nextDep;
        }
        return dep;
      });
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
        handoverBy: ts.dispatcherName || 'Kasir Operasional',
        receivedBy: ts.driverName,
        category: 'Uang Jalan / Sangu Supir',
        type: 'expense',
        companyId: matchedDeposit?.id || ts.companyId,
        companyName: matchedDeposit?.companyName || ts.companyName || ts.ownerCompany,
        amount: ts.totalPocketDisbursed,
        tripCode: ts.tripNumber,
        description: `Pencairan Uang Saku & Biaya Trip Sheet (${ts.tripNumber} / ${ts.suratJalanNumber}) - Rute: ${ts.originLocation} -> ${ts.destinationLocation}${matchedDeposit ? ` (Deposit: ${matchedDeposit.companyName})` : ''}`,
        paymentMethod: 'Dana Deposit Perusahaan',
        status: 'approved',
        receiptNumber: ts.suratJalanNumber || ts.tripNumber,
        receiptProofUrl: ts.tripProofUrl,
        accountId: matchedDeposit?.id || ts.pocketAccountId,
        accountName: matchedDeposit ? `Deposit: ${matchedDeposit.companyName}` : ts.pocketAccountName || 'Dana Deposit Perusahaan'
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
        disbursedBy: ts.dispatcherName || 'Kasir Operasional',
        receivedBy: ts.driverName,
        vehicleId: ts.vehicleId,
        nopol: ts.nopol,
        ownerCompany: matchedDeposit?.companyName || ts.companyName || ts.ownerCompany,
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
        accountId: matchedDeposit?.id || ts.pocketAccountId || '',
        accountName: matchedDeposit ? `Deposit: ${matchedDeposit.companyName}` : ts.pocketAccountName || 'Dana Deposit Perusahaan',
        sourceCompanyId: matchedDeposit?.id || ts.companyId,
        sourceCompanyName: matchedDeposit?.companyName || ts.companyName || ts.ownerCompany,
        sourceAccountType: 'deposit',
        paymentMethod: 'Dana Deposit Perusahaan',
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
      `Penerbitan ${ts.tripNumber} (${ts.suratJalanNumber}) unit ${ts.nopol} Supir: ${ts.driverName} Rute: ${ts.originLocation} -> ${ts.destinationLocation} (Uang Saku: ${formatRupiah(ts.totalPocketDisbursed)} - Deposit: ${matchedDeposit?.companyName || ts.companyName || '-'}).`,
      ts.id,
      ts.tripNumber,
      {
        nopol: ts.nopol,
        driver: ts.driverName,
        origin: ts.originLocation,
        dest: ts.destinationLocation,
        pocketMoney: ts.totalPocketDisbursed,
        company: matchedDeposit?.companyName
      },
      'success'
    );

    persistAll({
      vehicles: updatedVehicles,
      tripSheets: updatedTripSheets,
      companyDeposits: updatedCompanyDeposits,
      finances: updatedFinances,
      pocketFlows: updatedPocketFlows
    });
    pushToGas('addTripSheet', ts);
    if (updatedDepObj) pushToGas('updateCompanyDeposit', updatedDepObj);
    showToast(`Trip Sheet ${ts.tripNumber} (${ts.nopol}) diterbitkan! Dana Deposit ${matchedDeposit?.companyName || ''} terpotong & Buku Kas Operasional terupdate.`);
  };

  const handleUpdateTripSheet = (ts: TripSheet) => {
    if (!ts?.id) return;
    const targetId = String(ts.id).trim();
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const oldTrip = tripSheets.find(item => String(item.id).trim() === targetId);
    const updated = tripSheets.map(item => (String(item.id).trim() === targetId ? ts : item));
    setTripSheets(updated);
    saveStoredTripSheets(updated);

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
    const oldDep = oldTrip
      ? safeDeposits.find(d => (oldTrip.companyId && d.id === oldTrip.companyId) || (oldTrip.pocketAccountId && d.id === oldTrip.pocketAccountId)) ||
        safeDeposits.find(d => oldTrip.companyName && d.companyName.toLowerCase() === oldTrip.companyName.toLowerCase()) ||
        safeDeposits.find(d => oldVeh?.ownerCompany && d.companyName.toLowerCase() === oldVeh.ownerCompany.toLowerCase())
      : undefined;
    const newDep =
      safeDeposits.find(d => (ts.companyId && d.id === ts.companyId) || (ts.pocketAccountId && d.id === ts.pocketAccountId)) ||
      safeDeposits.find(d => ts.companyName && d.companyName.toLowerCase() === ts.companyName.toLowerCase()) ||
      safeDeposits.find(d => veh?.ownerCompany && d.companyName.toLowerCase() === veh.ownerCompany.toLowerCase());

    let updatedCompanyDeposits = safeDeposits;
    if (oldDep || newDep) {
      updatedCompanyDeposits = safeDeposits.map(dep => {
        let bal = dep.currentBalance || 0;
        let used = dep.totalUsed || 0;
        let changed = false;
        if (oldDep && dep.id === oldDep.id && oldTrip && oldTrip.pocketSettlementStatus !== 'pending') {
          bal += oldTrip.totalPocketDisbursed || 0;
          used = Math.max(0, used - (oldTrip.totalPocketDisbursed || 0));
          changed = true;
        }
        if (newDep && dep.id === newDep.id && ts.pocketSettlementStatus !== 'pending') {
          bal -= ts.totalPocketDisbursed || 0;
          used += ts.totalPocketDisbursed || 0;
          changed = true;
        }
        if (!changed) return dep;
        const nextDep: CompanyDeposit = {
          ...dep,
          currentBalance: bal,
          totalUsed: used,
          status:
            bal <= 0
              ? 'depleted'
              : bal <= (dep.minimumBalanceWarning || 0)
              ? 'warning'
              : 'active'
        };
        pushToGas('updateCompanyDeposit', nextDep);
        return nextDep;
      });
      setCompanyDeposits(updatedCompanyDeposits);
      saveStoredCompanyDeposits(updatedCompanyDeposits);
    }

    // Update linked finance record in Buku Kas Operasional
    const linkedFinanceId = `FIN-TS-${targetId}`;
    let updatedFinances = asArray<OperationalFinance>(finances);
    if (ts.totalPocketDisbursed > 0 && ts.pocketSettlementStatus !== 'pending') {
      const linkedFinance: OperationalFinance = {
        id: linkedFinanceId,
        date: ts.departureDate,
        vehicleId: ts.vehicleId,
        nopol: ts.nopol,
        driverId: ts.driverId,
        driverNip: ts.driverNip,
        driverName: ts.driverName,
        handoverBy: ts.dispatcherName || 'Kasir Operasional',
        receivedBy: ts.driverName,
        category: 'Uang Jalan / Sangu Supir',
        type: 'expense',
        companyId: newDep?.id || ts.companyId,
        companyName: newDep?.companyName || ts.companyName || ts.ownerCompany,
        amount: ts.totalPocketDisbursed,
        tripCode: ts.tripNumber,
        description: `Pencairan Uang Saku & Biaya Trip Sheet (${ts.tripNumber} / ${ts.suratJalanNumber}) - Rute: ${ts.originLocation} -> ${ts.destinationLocation}${newDep ? ` (Deposit: ${newDep.companyName})` : ''}`,
        paymentMethod: 'Dana Deposit Perusahaan',
        status: 'approved',
        receiptNumber: ts.suratJalanNumber || ts.tripNumber,
        receiptProofUrl: ts.tripProofUrl,
        accountId: newDep?.id || ts.pocketAccountId,
        accountName: newDep ? `Deposit: ${newDep.companyName}` : ts.pocketAccountName || 'Dana Deposit Perusahaan'
      };
      const exists = updatedFinances.some(f => f.id === linkedFinanceId);
      updatedFinances = exists
        ? updatedFinances.map(f => (f.id === linkedFinanceId ? linkedFinance : f))
        : [linkedFinance, ...updatedFinances];
      setFinances(updatedFinances);
      pushToGas(exists ? 'updateFinance' : 'addFinance', linkedFinance);
    }

    createActivityLog(
      'tripsheet',
      'update',
      'Pembaruan Trip Sheet',
      `Pembaruan status/rute perjalanan ${ts.tripNumber} (${ts.nopol}) - Status: ${ts.status.toUpperCase()}.`,
      ts.id,
      ts.tripNumber,
      { status: ts.status, actualExpense: ts.actualTripExpense },
      'primary'
    );

    persistAll({
      vehicles: updatedVehicles,
      tripSheets: updated,
      companyDeposits: updatedCompanyDeposits,
      finances: updatedFinances
    });
    pushToGas('updateTripSheet', ts);
    showToast(`Data Trip Sheet ${ts.tripNumber} & Buku Kas Operasional berhasil diperbarui!`);
  };

  const handleDeleteTripSheet = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const target = tripSheets.find(t => String(t.id).trim() === targetId);
    const updated = tripSheets.filter(t => String(t.id).trim() !== targetId);
    setTripSheets(updated);
    saveStoredTripSheets(updated);

    let updatedCompanyDeposits = safeDeposits;
    if (target && target.totalPocketDisbursed > 0 && target.pocketSettlementStatus !== 'pending') {
      const veh = vehicles.find(v => v.id === target.vehicleId || v.nopol === target.nopol);
      const matchedDep =
        safeDeposits.find(d => (target.companyId && d.id === target.companyId) || (target.pocketAccountId && d.id === target.pocketAccountId)) ||
        safeDeposits.find(d => target.companyName && d.companyName.toLowerCase() === target.companyName.toLowerCase()) ||
        safeDeposits.find(d => veh?.ownerCompany && d.companyName.toLowerCase() === veh.ownerCompany.toLowerCase());

      if (matchedDep) {
        updatedCompanyDeposits = safeDeposits.map(dep => {
          if (dep.id === matchedDep.id) {
            const nextBal = (dep.currentBalance || 0) + target.totalPocketDisbursed;
            const nextDep: CompanyDeposit = {
              ...dep,
              currentBalance: nextBal,
              totalUsed: Math.max(0, (dep.totalUsed || 0) - target.totalPocketDisbursed),
              status: nextBal <= (dep.minimumBalanceWarning || 0) ? 'warning' : 'active'
            };
            pushToGas('updateCompanyDeposit', nextDep);
            return nextDep;
          }
          return dep;
        });
        setCompanyDeposits(updatedCompanyDeposits);
        saveStoredCompanyDeposits(updatedCompanyDeposits);
      }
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
      `Penghapusan trip sheet ${target?.tripNumber || targetId} unit ${target?.nopol || '-'} & pengembalian saldo deposit.`,
      targetId,
      target?.tripNumber || targetId,
      undefined,
      'danger'
    );

    persistAll({
      tripSheets: updated,
      companyDeposits: updatedCompanyDeposits,
      finances: updatedFinances,
      pocketFlows: updatedPocketFlows
    });
    pushToGas('deleteTripSheet', { id: targetId });
    pushToGas('deleteFinance', { id: linkedFinanceId });
    pushToGas('deletePocketFlow', { id: linkedPocketId });
    showToast(`Trip Sheet ${target?.tripNumber || targetId} berhasil dihapus & saldo deposit dikembalikan`, 'info');
  };

  // --- Handlers: Arus Kas Peralatan & Perlengkapan Armada ---
  const handleAddEquipment = (eq: EquipmentCashFlow) => {
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const updatedEquipment = [eq, ...equipmentList];
    setEquipmentList(updatedEquipment);
    saveStoredEquipment(updatedEquipment);

    // Potong saldo rekening jika ada transaksi pembelian
    let updatedAccounts = safeAccounts;
    if (eq.type === 'expense' && eq.accountId && eq.totalAmount > 0) {
      updatedAccounts = safeAccounts.map(acc => {
        if (acc.id === eq.accountId) {
          return { ...acc, currentBalance: acc.currentBalance - eq.totalAmount };
        }
        return acc;
      });
      setAccounts(updatedAccounts);
    }

    // Integrasi dengan master deposit: kurangi saldo deposit perusahaan jika dibeli atas beban perusahaan
    let updatedCompanies = safeDeposits;
    if (eq.type === 'expense' && eq.purchasedByCompany && eq.totalAmount > 0) {
      updatedCompanies = safeDeposits.map(c => {
        if (c.companyName.toLowerCase() === eq.purchasedByCompany?.toLowerCase() || c.id === eq.purchasedByCompany) {
          const newBal = (c.currentBalance || 0) - eq.totalAmount;
          return {
            ...c,
            currentBalance: newBal,
            totalUsed: (c.totalUsed || 0) + eq.totalAmount,
            status: (newBal <= (c.minimumBalanceWarning || 0) ? 'warning' : c.status) as any
          };
        }
        return c;
      });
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
        handoverBy: eq.handoverBy,
        receivedBy: eq.recipientName,
        category: 'Pembelian Peralatan & Perlengkapan',
        type: 'expense',
        companyName: eq.purchasedByCompany || eq.ownerCompany,
        amount: eq.totalAmount,
        description: `Belanja Peralatan [${eq.category}] ${eq.equipmentName} (${eq.quantity} ${eq.unit})${eq.supplierOrStore ? ` - Toko: ${eq.supplierOrStore}` : ''}`,
        paymentMethod: eq.paymentMethod || 'Cash / Uang Kas',
        status: 'approved',
        receiptNumber: eq.receiptNumber,
        receiptProofUrl: eq.receiptProofUrl,
        accountId: eq.accountId,
        accountName: eq.accountName
      };
      updatedFinances = [linkedFinance, ...updatedFinances.filter(f => f.id !== linkedFinance.id)];
      setFinances(updatedFinances);
      pushToGas('addFinance', linkedFinance);
    }

    createActivityLog(
      'equipment',
      'create',
      'Belanja Peralatan Armada',
      `Pembelian ${eq.equipmentName} (${eq.quantity} ${eq.unit}) kategori ${eq.category} (${formatRupiah(eq.totalAmount)}). Bukti nota: ${eq.receiptProofUrl ? 'Ada' : 'Tidak'}.`,
      eq.id,
      eq.equipmentName,
      { item: eq.equipmentName, category: eq.category, cost: eq.totalAmount },
      'success'
    );

    persistAll({
      accounts: updatedAccounts,
      companyDeposits: updatedCompanies,
      equipment: updatedEquipment,
      finances: updatedFinances
    });
    pushToGas('addEquipmentFlow', eq);
    showToast(`Peralatan ${eq.equipmentName} (${formatRupiah(eq.totalAmount)}) berhasil dicatat & terintegrasi ke buku kas!`);
  };

  const handleUpdateEquipment = (eq: EquipmentCashFlow) => {
    if (!eq?.id) return;
    const targetId = String(eq.id).trim();
    const updated = equipmentList.map(item => (String(item.id).trim() === targetId ? eq : item));
    setEquipmentList(updated);
    saveStoredEquipment(updated);

    createActivityLog(
      'equipment',
      'update',
      'Ubah Data Peralatan',
      `Pembaruan data peralatan/alat kerja ${eq.equipmentName} (${eq.category}).`,
      eq.id,
      eq.equipmentName,
      undefined,
      'primary'
    );

    persistAll({ equipment: updated });
    pushToGas('updateEquipmentFlow', eq);
    showToast(`Data peralatan ${eq.equipmentName} diperbarui!`);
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

    // Kembalikan saldo kas jika menghapus transaksi pengeluaran
    let updatedAccounts = safeAccounts;
    if (target?.type === 'expense' && target.accountId && target.totalAmount > 0) {
      updatedAccounts = safeAccounts.map(a => {
        if (a.id === target.accountId) {
          return { ...a, currentBalance: a.currentBalance + target.totalAmount };
        }
        return a;
      });
      setAccounts(updatedAccounts);
    }

    // Kembalikan saldo deposit perusahaan jika ada pembebanan perusahaan
    let updatedCompanies = safeDeposits;
    if (target?.type === 'expense' && target.purchasedByCompany && target.totalAmount > 0) {
      updatedCompanies = safeDeposits.map(c => {
        if (c.companyName.toLowerCase() === target.purchasedByCompany?.toLowerCase() || c.id === target.purchasedByCompany) {
          return {
            ...c,
            currentBalance: (c.currentBalance || 0) + target.totalAmount,
            totalUsed: Math.max(0, (c.totalUsed || 0) - target.totalAmount)
          };
        }
        return c;
      });
      setCompanyDeposits(updatedCompanies);
      saveStoredCompanyDeposits(updatedCompanies);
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
      `Penghapusan catatan belanja alat ${target?.equipmentName || targetId}.`,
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
    showToast(`Catatan peralatan ${target?.equipmentName || targetId} dihapus & saldo dikembalikan`, 'info');
  };

  // --- Handlers: Arus Kas Saku Driver Untuk Perjalanan ---
  const handleAddPocketFlow = (pf: DriverPocketCashFlow) => {
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const updatedFlows = [pf, ...asArray<DriverPocketCashFlow>(pocketFlows)];
    setPocketFlows(updatedFlows);
    saveStoredPocketFlows(updatedFlows);

    // Potong saldo rekening operasional atau deposit perusahaan pencairan uang saku
    let updatedAccounts = safeAccounts;
    let updatedCompanyDeposits = safeDeposits;

    const matchedDeposit = safeDeposits.find(
      (d) => d.id === pf.accountId || pf.accountId === `deposit_${d.id}` || (pf.sourceCompanyId && (d.id === pf.sourceCompanyId || pf.sourceCompanyId === `deposit_${d.id}`))
    );

    const matchedAccount = safeAccounts.find((a) => a.id === pf.accountId);

    if (matchedDeposit && pf.totalGiven > 0) {
      updatedCompanyDeposits = safeDeposits.map((dep) => {
        if (dep.id === matchedDeposit.id) {
          const nextBal = dep.currentBalance - pf.totalGiven;
          return {
            ...dep,
            currentBalance: nextBal,
            totalUsed: (dep.totalUsed || 0) + pf.totalGiven,
            status:
              nextBal <= 0
                ? 'depleted'
                : nextBal <= dep.minimumBalanceWarning
                ? 'warning'
                : 'active'
          };
        }
        return dep;
      });
      setCompanyDeposits(updatedCompanyDeposits);
      saveStoredCompanyDeposits(updatedCompanyDeposits);
    } else if (matchedAccount && pf.totalGiven > 0) {
      // Potong saldo rekening keuangan
      updatedAccounts = safeAccounts.map((acc) => {
        if (acc.id === matchedAccount.id) {
          return { ...acc, currentBalance: acc.currentBalance - pf.totalGiven };
        }
        return acc;
      });
      setAccounts(updatedAccounts);

      // Sinkronkan juga ke master deposit perusahaan jika rekening terkait perusahaan deposit
      const linkedDeposit = safeDeposits.find(
        (d) =>
          (matchedAccount.companyId && d.id === matchedAccount.companyId) ||
          (matchedAccount.companyName && d.companyName.toLowerCase() === matchedAccount.companyName.toLowerCase()) ||
          (pf.sourceCompanyName && d.companyName.toLowerCase() === pf.sourceCompanyName.toLowerCase())
      );

      if (linkedDeposit) {
        updatedCompanyDeposits = safeDeposits.map((dep) => {
          if (dep.id === linkedDeposit.id) {
            const nextBal = dep.currentBalance - pf.totalGiven;
            return {
              ...dep,
              currentBalance: nextBal,
              totalUsed: (dep.totalUsed || 0) + pf.totalGiven,
              status:
                nextBal <= 0
                  ? 'depleted'
                  : nextBal <= dep.minimumBalanceWarning
                  ? 'warning'
                  : 'active'
            };
          }
          return dep;
        });
        setCompanyDeposits(updatedCompanyDeposits);
        saveStoredCompanyDeposits(updatedCompanyDeposits);
      }
    }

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
        handoverBy: pf.disbursedBy,
        receivedBy: pf.receivedBy || pf.driverName,
        category: 'Uang Jalan & Saku Supir',
        type: 'expense',
        companyId: pf.sourceCompanyId,
        companyName: pf.sourceCompanyName || pf.ownerCompany,
        amount: pf.totalGiven,
        tripCode: pf.tripCode,
        description: `Pencairan Saku Driver (${pf.tripCode}) - Rute: ${pf.originLocation} -> ${pf.destinationLocation}`,
        paymentMethod: pf.paymentMethod || 'Cash / Uang Kas',
        status: 'approved',
        receiptNumber: pf.tripCode,
        receiptProofUrl: pf.receiptProofUrl,
        accountId: pf.accountId,
        accountName: pf.accountName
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
      `Pencairan uang saku perjalanan ${pf.tripCode} supir ${pf.driverName} (${pf.nopol}) sebesar ${formatRupiah(pf.totalGiven)} sumber kas [${pf.sourceCompanyName || pf.ownerCompany || 'Fleet'}] ${pf.accountName}.`,
      pf.id,
      pf.tripCode,
      { driver: pf.driverName, nopol: pf.nopol, amount: pf.totalGiven, company: pf.sourceCompanyName || pf.ownerCompany },
      'success'
    );

    persistAll({
      accounts: updatedAccounts,
      companyDeposits: updatedCompanyDeposits,
      pocketFlows: updatedFlows,
      finances: updatedFinances,
      tripSheets: updatedTripSheets
    });
    pushToGas('addPocketFlow', pf);
    showToast(`Uang saku ${pf.driverName} (${formatRupiah(pf.totalGiven)}) berhasil dicairkan & terintegrasi ke Buku Kas!`);
  };

  const handleUpdatePocketFlow = (pf: DriverPocketCashFlow) => {
    if (!pf?.id) return;
    const targetId = String(pf.id).trim();
    const updated = asArray<DriverPocketCashFlow>(pocketFlows).map(item => (String(item.id).trim() === targetId ? pf : item));
    setPocketFlows(updated);
    saveStoredPocketFlows(updated);

    createActivityLog(
      'pocket_money',
      'update',
      'Rekonsiliasi / Ubah Uang Saku',
      `Penyelesaian / update uang saku ${pf.tripCode} supir ${pf.driverName} - Status: ${pf.status.toUpperCase()}.`,
      pf.id,
      pf.tripCode,
      { status: pf.status, real: pf.actualExpense, balance: pf.remainingBalance },
      'primary'
    );

    persistAll({ pocketFlows: updated });
    pushToGas('updatePocketFlow', pf);
    showToast(`Data uang saku ${pf.tripCode} berhasil diperbarui!`);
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

    // Kembalikan saldo kas & deposit perusahaan jika ada pembatalan uang saku
    let updatedAccounts = safeAccounts;
    let updatedCompanyDeposits = safeDeposits;

    if (target && target.totalGiven > 0) {
      const matchedDeposit = safeDeposits.find(
        (d) => d.id === target.accountId || target.accountId === `deposit_${d.id}` || (target.sourceCompanyId && (d.id === target.sourceCompanyId || target.sourceCompanyId === `deposit_${d.id}`))
      );
      const matchedAccount = safeAccounts.find((a) => a.id === target.accountId);

      if (matchedDeposit) {
        updatedCompanyDeposits = safeDeposits.map((dep) => {
          if (dep.id === matchedDeposit.id) {
            const nextBal = dep.currentBalance + target.totalGiven;
            return {
              ...dep,
              currentBalance: nextBal,
              totalUsed: Math.max(0, (dep.totalUsed || 0) - target.totalGiven),
              status: nextBal <= dep.minimumBalanceWarning ? 'warning' : 'active'
            };
          }
          return dep;
        });
        setCompanyDeposits(updatedCompanyDeposits);
        saveStoredCompanyDeposits(updatedCompanyDeposits);
      } else if (matchedAccount) {
        updatedAccounts = safeAccounts.map((acc) => {
          if (acc.id === matchedAccount.id) {
            return { ...acc, currentBalance: acc.currentBalance + target.totalGiven };
          }
          return acc;
        });
        setAccounts(updatedAccounts);

        const linkedDeposit = safeDeposits.find(
          (d) =>
            (matchedAccount.companyId && d.id === matchedAccount.companyId) ||
            (matchedAccount.companyName && d.companyName.toLowerCase() === matchedAccount.companyName.toLowerCase()) ||
            (target.sourceCompanyName && d.companyName.toLowerCase() === target.sourceCompanyName.toLowerCase())
        );

        if (linkedDeposit) {
          updatedCompanyDeposits = safeDeposits.map((dep) => {
            if (dep.id === linkedDeposit.id) {
              const nextBal = dep.currentBalance + target.totalGiven;
              return {
                ...dep,
                currentBalance: nextBal,
                totalUsed: Math.max(0, (dep.totalUsed || 0) - target.totalGiven),
                status: nextBal <= dep.minimumBalanceWarning ? 'warning' : 'active'
              };
            }
            return dep;
          });
          setCompanyDeposits(updatedCompanyDeposits);
          saveStoredCompanyDeposits(updatedCompanyDeposits);
        }
      }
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
      `Penghapusan catatan uang saku ${target?.tripCode || targetId} supir ${target?.driverName || '-'}.`,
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
    showToast(`Catatan uang saku ${target?.tripCode || targetId} dihapus & saldo dikembalikan.`, 'info');
  };

  // --- Handlers: Maintenance ---
  const handleAddMaintenance = (m: MaintenanceRecord) => {
    const safeAccounts = asArray<FinancialAccount>(accounts);
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const updatedMaint = [m, ...maintenance];
    setMaintenance(updatedMaint);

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

    // Match Dana Deposit Perusahaan Rekanan
    const veh = vehicles.find(v => v.id === m.vehicleId || v.nopol === m.nopol);
    const matchedDeposit =
      safeDeposits.find(d => (m.companyId && d.id === m.companyId) || (m.accountId && d.id === m.accountId)) ||
      safeDeposits.find(d => m.companyName && d.companyName.toLowerCase() === m.companyName.toLowerCase()) ||
      safeDeposits.find(d => veh?.ownerCompany && d.companyName.toLowerCase() === veh.ownerCompany.toLowerCase());

    let updatedCompanyDeposits = safeDeposits;
    let updatedDepObj: CompanyDeposit | undefined;
    if (matchedDeposit && m.totalCost > 0) {
      updatedCompanyDeposits = safeDeposits.map(dep => {
        if (dep.id === matchedDeposit.id) {
          const nextBal = (dep.currentBalance || 0) - m.totalCost;
          const nextDep: CompanyDeposit = {
            ...dep,
            currentBalance: nextBal,
            totalUsed: (dep.totalUsed || 0) + m.totalCost,
            status:
              nextBal <= 0
                ? 'depleted'
                : nextBal <= (dep.minimumBalanceWarning || 0)
                ? 'warning'
                : 'active'
          };
          updatedDepObj = nextDep;
          return nextDep;
        }
        return dep;
      });
      setCompanyDeposits(updatedCompanyDeposits);
      saveStoredCompanyDeposits(updatedCompanyDeposits);
    }

    let updatedAccounts = safeAccounts;
    let selectedAccountName = matchedDeposit
      ? `Deposit: ${matchedDeposit.companyName}`
      : 'Kas Utama Bengkel';
    if (m.accountId && !matchedDeposit) {
      updatedAccounts = safeAccounts.map(a => {
        if (a.id === m.accountId) {
          selectedAccountName = a.accountName;
          return { ...a, currentBalance: a.currentBalance - m.totalCost };
        }
        return a;
      });
      setAccounts(updatedAccounts);
    }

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
        companyId: matchedDeposit?.id || m.companyId,
        companyName: matchedDeposit?.companyName || m.companyName || veh?.ownerCompany,
        amount: m.totalCost,
        description: `SPK Servis Bengkel ${m.nopol} (${m.workOrderNumber}) - ${m.serviceType}: ${m.workshopName}${matchedDeposit ? ` (Deposit: ${matchedDeposit.companyName})` : ''}`,
        paymentMethod: matchedDeposit ? 'Dana Deposit Perusahaan' : m.accountId ? 'Transfer' : 'Cash / Uang Kas',
        status: 'approved',
        receiptNumber: m.workOrderNumber,
        receiptProofUrl: m.receiptProofUrl,
        accountId: matchedDeposit?.id || m.accountId,
        accountName: m.accountName || selectedAccountName
      };
      createdFinance = newFinance;
      nextFinances = [newFinance, ...nextFinances.filter(f => f.id !== newFinance.id)];
      setFinances(nextFinances);
    }

    createActivityLog(
      'maintenance',
      'create',
      'SPK Servis Bengkel Baru',
      `Penerbitan SPK servis ${m.serviceType} unit ${m.nopol} di ${m.workshopName} (${formatRupiah(m.totalCost)})${matchedDeposit ? ` - Potong Deposit: ${matchedDeposit.companyName}` : ''}.`,
      m.id,
      m.nopol,
      { workshop: m.workshopName, totalCost: m.totalCost, status: m.status, company: matchedDeposit?.companyName },
      'success'
    );

    persistAll({
      vehicles: updatedVehicles,
      finances: nextFinances,
      maintenance: updatedMaint,
      accounts: updatedAccounts,
      companyDeposits: updatedCompanyDeposits
    });
    pushToGas('addMaintenance', m);
    if (createdFinance) pushToGas('addFinance', createdFinance);
    if (updatedDepObj) pushToGas('updateCompanyDeposit', updatedDepObj);
    showToast(`SPK Perawatan ${m.nopol} (${formatRupiah(m.totalCost)}) tersimpan, Dana Deposit ${matchedDeposit?.companyName || ''} terpotong & Buku Kas Operasional terupdate!`);
  };

  const handleUpdateMaintenance = (m: MaintenanceRecord) => {
    if (!m?.id) return;
    const targetId = String(m.id).trim();
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const oldMaint = maintenance.find(item => String(item.id).trim() === targetId);
    const updated = maintenance.map(item => (String(item.id).trim() === targetId ? m : item));
    setMaintenance(updated);

    const veh = vehicles.find(v => v.id === m.vehicleId || v.nopol === m.nopol);
    const oldVeh = oldMaint ? vehicles.find(v => v.id === oldMaint.vehicleId || v.nopol === oldMaint.nopol) : undefined;
    const oldDep = oldMaint
      ? safeDeposits.find(d => (oldMaint.companyId && d.id === oldMaint.companyId) || (oldMaint.accountId && d.id === oldMaint.accountId)) ||
        safeDeposits.find(d => oldMaint.companyName && d.companyName.toLowerCase() === oldMaint.companyName.toLowerCase()) ||
        safeDeposits.find(d => oldVeh?.ownerCompany && d.companyName.toLowerCase() === oldVeh.ownerCompany.toLowerCase())
      : undefined;
    const newDep =
      safeDeposits.find(d => (m.companyId && d.id === m.companyId) || (m.accountId && d.id === m.accountId)) ||
      safeDeposits.find(d => m.companyName && d.companyName.toLowerCase() === m.companyName.toLowerCase()) ||
      safeDeposits.find(d => veh?.ownerCompany && d.companyName.toLowerCase() === veh.ownerCompany.toLowerCase());

    let updatedCompanyDeposits = safeDeposits;
    if (oldDep || newDep) {
      updatedCompanyDeposits = safeDeposits.map(dep => {
        let bal = dep.currentBalance || 0;
        let used = dep.totalUsed || 0;
        let changed = false;
        if (oldDep && dep.id === oldDep.id && oldMaint) {
          bal += oldMaint.totalCost || 0;
          used = Math.max(0, used - (oldMaint.totalCost || 0));
          changed = true;
        }
        if (newDep && dep.id === newDep.id) {
          bal -= m.totalCost || 0;
          used += m.totalCost || 0;
          changed = true;
        }
        if (!changed) return dep;
        const nextDep: CompanyDeposit = {
          ...dep,
          currentBalance: bal,
          totalUsed: used,
          status:
            bal <= 0
              ? 'depleted'
              : bal <= (dep.minimumBalanceWarning || 0)
              ? 'warning'
              : 'active'
        };
        pushToGas('updateCompanyDeposit', nextDep);
        return nextDep;
      });
      setCompanyDeposits(updatedCompanyDeposits);
      saveStoredCompanyDeposits(updatedCompanyDeposits);
    }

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
        companyId: newDep?.id || m.companyId,
        companyName: newDep?.companyName || m.companyName || veh?.ownerCompany,
        amount: m.totalCost,
        description: `SPK Servis Bengkel ${m.nopol} (${m.workOrderNumber}) - ${m.serviceType}: ${m.workshopName}${newDep ? ` (Deposit: ${newDep.companyName})` : ''}`,
        paymentMethod: 'Dana Deposit Perusahaan',
        status: 'approved',
        receiptNumber: m.workOrderNumber,
        receiptProofUrl: m.receiptProofUrl,
        accountId: newDep?.id || m.accountId,
        accountName: newDep ? `Deposit: ${newDep.companyName}` : m.accountName || 'Kas Utama Bengkel'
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
      `Pembaruan data servis unit ${m.nopol} (${m.serviceType}).`,
      m.id,
      m.nopol,
      undefined,
      'primary'
    );
    persistAll({
      maintenance: updated,
      finances: updatedFinances,
      companyDeposits: updatedCompanyDeposits
    });
    pushToGas('updateMaintenance', m);
    showToast('Data perawatan & Buku Kas Operasional berhasil diperbarui!');
  };

  const handleDeleteMaintenance = (id: string) => {
    const targetId = String(id || '').trim();
    if (!targetId) return;
    const safeDeposits = asArray<CompanyDeposit>(companyDeposits);
    const target = maintenance.find(m => String(m.id).trim() === targetId);
    const updated = maintenance.filter(m => String(m.id).trim() !== targetId);
    setMaintenance(updated);

    let updatedCompanyDeposits = safeDeposits;
    if (target && target.totalCost > 0) {
      const veh = vehicles.find(v => v.id === target.vehicleId || v.nopol === target.nopol);
      const matchedDep =
        safeDeposits.find(d => (target.companyId && d.id === target.companyId) || (target.accountId && d.id === target.accountId)) ||
        safeDeposits.find(d => target.companyName && d.companyName.toLowerCase() === target.companyName.toLowerCase()) ||
        safeDeposits.find(d => veh?.ownerCompany && d.companyName.toLowerCase() === veh.ownerCompany.toLowerCase());

      if (matchedDep) {
        updatedCompanyDeposits = safeDeposits.map(dep => {
          if (dep.id === matchedDep.id) {
            const nextBal = (dep.currentBalance || 0) + target.totalCost;
            const nextDep: CompanyDeposit = {
              ...dep,
              currentBalance: nextBal,
              totalUsed: Math.max(0, (dep.totalUsed || 0) - target.totalCost),
              status: nextBal <= (dep.minimumBalanceWarning || 0) ? 'warning' : 'active'
            };
            pushToGas('updateCompanyDeposit', nextDep);
            return nextDep;
          }
          return dep;
        });
        setCompanyDeposits(updatedCompanyDeposits);
        saveStoredCompanyDeposits(updatedCompanyDeposits);
      }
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
      `Penghapusan data servis bengkel ${target?.nopol || targetId} & pengembalian saldo deposit.`,
      targetId,
      target?.nopol || targetId,
      undefined,
      'danger'
    );
    persistAll({
      maintenance: updated,
      finances: updatedFinances,
      companyDeposits: updatedCompanyDeposits
    });
    pushToGas('deleteMaintenance', { id: targetId });
    pushToGas('deleteFinance', { id: linkedFinanceId });
    showToast('Data perawatan dihapus & saldo deposit dikembalikan', 'info');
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

    // If current session is updated (or matches active userId / role), sync session data immediately
    if (
      authSession &&
      (authSession.userId === normalizedUser.id ||
        currentUserId === normalizedUser.id ||
        userRole === normalizedUser.role)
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

  // Manual Full Sync Trigger (Real-time 2-way synchronization)
  const handleManualSync = async () => {
    if (!gasConfig.webAppUrl) {
      if (userRole === 'owner' && (authSession?.userRole || userRole) === 'owner') {
        setIsDeployModalOpen(true);
      } else {
        showToast('Konfigurasi Apps Script hanya dapat diakses oleh Owner.', 'info');
      }
      return;
    }
    setIsSyncing(true);
    showToast('Sinkronisasi Batch seluruh 26 tabel Operasional & Master Referensi ke Google Spreadsheet...', 'info');
    try {
      await syncToGoogleAppsScript(gasConfig.webAppUrl, 'bulkSync', {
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
      });
      await pullFromGas(true);
      showToast('Sinkronisasi seluruh tabel Operasional & Master Referensi ke Google Spreadsheet berhasil!');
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
        <main className="flex-1 overflow-y-auto p-3.5 sm:p-6 lg:p-8 pb-24 lg:pb-8 bg-slate-50">
          <div className="max-w-7xl mx-auto space-y-6">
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
                    onClick={() => setCurrentTab('dashboard')}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm transition flex items-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali ke Dasbor Utama</span>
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
                    onSyncSpreadsheet={() => pullFromGas(false)}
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
          config={gasConfig}
          onSaveConfig={(cfg) => {
            setGasConfig(cfg);
            saveGoogleSheetsConfig(cfg);
            if (cfg.webAppUrl && cfg.webAppUrl.startsWith('http')) {
              pullFromGas(false);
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
      />
    </div>
  );
}

export default App;
