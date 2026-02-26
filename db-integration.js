// ===== INTEGRACIÓN DE BASE DE DATOS REMOTA EN SISTEMA POS =====
// Inserta este script en el HTML justo ANTES del script principal del sistema

(function() {
    'use strict';

    // Guardar funciones originales
    const OriginalSystem = window.System;
    const originalInit = OriginalSystem?.init || (() => {});
    const originalSave = OriginalSystem?.save || (() => {});

    // Sistema mejorado con sincronización
    window.SystemWithDB = {
        // Cargar datos desde BD remota
        async loadFromRemote() {
            if (!window.syncService || !window.syncService.isOnline) {
                console.log('[BD] Cargando desde localStorage...');
                return null;
            }

            try {
                console.log('[BD] Intentando sincronizar con servidor...');
                const remoteData = await window.syncService.getAllData();
                
                if (remoteData) {
                    console.log('[BD] ✓ Datos cargados desde servidor');
                    return remoteData;
                }
            } catch (err) {
                console.warn('[BD] Error cargando datos remotos:', err);
            }
            
            return null;
        },

        // Reemplazar la función init
        init: async function() {
            try {
                // Intentar cargar datos remotos
                const remoteData = await this.loadFromRemote();
                
                if (remoteData && Object.keys(remoteData).length > 0) {
                    // Fusionar datos remotos con la estructura local
                    for (const key in remoteData) {
                        if (window.db && key in window.db) {
                            window.db[key] = remoteData[key];
                        }
                    }
                    console.log('[BD] Base de datos sincronizada');
                } else {
                    console.log('[BD] Usando localStorage local');
                    // Cargar desde localStorage como fallback
                    const s = localStorage.getItem('pos_v85_checklist_final');
                    if (s) {
                        window.db = JSON.parse(s);
                    }
                }

                // Llamar al init original del sistema
                if (originalInit && typeof originalInit === 'function') {
                    await originalInit.call(window.System);
                }

                // Habilitar sincronización automática después de 2 segundos
                setTimeout(() => {
                    if (window.syncService) {
                        window.syncService.enableAutoSync(30); // Sincronizar cada 30 segundos
                        console.log('[BD] Sincronización automática habilitada');
                    }
                }, 2000);

            } catch (err) {
                console.error('[BD] Error en inicialización:', err);
                // Fallback: ejecutar init original si hay error
                if (originalInit && typeof originalInit === 'function') {
                    originalInit.call(window.System);
                }
            }
        },

        // Reemplazar la función save
        save: async function() {
            try {
                // Guardar en localStorage como siempre
                localStorage.setItem('pos_v85_checklist_final', JSON.stringify(window.db));

                // Intentar guardar en BD remota si está disponible
                if (window.syncService && window.syncService.isOnline) {
                    // Sincronizar datos principales
                    const updates = [
                        { key: 'db_full', value: window.db }
                    ];
                    
                    await window.syncService.syncMultiple(updates);
                    console.log('[BD] Datos guardados en servidor');
                } else {
                    console.log('[BD] Servidor offline, datos guardados localmente');
                }

                // Llamar al update del header si existe
                if (window.UI && typeof window.UI.updateHeader === 'function') {
                    window.UI.updateHeader();
                }

            } catch (err) {
                console.error('[BD] Error guardando:', err);
                // Asegurar que al menos se guarde en localStorage
                localStorage.setItem('pos_v85_checklist_final', JSON.stringify(window.db));
            }
        },

        // Borrar respaldo remoto
        async backupRemote() {
            if (!window.syncService || !window.syncService.isOnline) {
                console.warn('[BD] No hay conexión para respaldo remoto');
                return false;
            }

            try {
                const result = await window.syncService.createBackup();
                return result ? true : false;
            } catch (err) {
                console.error('[BD] Error en respaldo remoto:', err);
                return false;
            }
        }
    };

    // Reemplazar funciones del sistema original
    if (OriginalSystem) {
        OriginalSystem.init = function() { return SystemWithDB.init(); };
        OriginalSystem.save = function() { return SystemWithDB.save(); };
    }

    // Exponer para uso manual
    window.RemoteDB = {
        isOnline: () => window.syncService?.isOnline || false,
        getAllData: () => window.syncService?.getAllData() || null,
        createBackup: () => window.syncService?.createBackup() || null,
        listBackups: () => window.syncService?.listBackups() || [],
        restoreBackup: (id) => window.syncService?.restoreBackup(id) || null,
        syncPending: () => window.syncService?.syncPending() || null,
        saveData: (key, value) => window.syncService?.saveData(key, value) || null,
    };

    console.log('[BD] ✓ Sistema de base de datos remota cargado');
})();
