// ===== SERVICIO DE SINCRONIZACIÓN CON BD REMOTA =====
class SyncService {
    constructor(serverUrl = 'http://localhost:3000') {
        this.serverUrl = serverUrl;
        this.isOnline = false;
        this.syncInterval = null;
        this.pendingChanges = [];
        this.isSyncing = false;
        
        // Verificar conexión
        this.checkConnection();
        setInterval(() => this.checkConnection(), 10000);
    }

    // Verificar si el servidor está disponible
    async checkConnection() {
        try {
            const response = await fetch(`${this.serverUrl}/api/health`);
            this.isOnline = response.ok;
            console.log(`[BD] ${this.isOnline ? '✅ Conectado' : '❌ Desconectado'}`);
        } catch (err) {
            this.isOnline = false;
        }
    }

    // Obtener todos los datos
    async getAllData() {
        if (!this.isOnline) {
            console.warn('[BD] Servidor offline, usando localStorage');
            return null;
        }
        
        try {
            const response = await fetch(`${this.serverUrl}/api/data`);
            if (!response.ok) throw new Error('Error al obtener datos');
            return await response.json();
        } catch (err) {
            console.error('[BD] Error:', err);
            return null;
        }
    }

    // Guardar un dato
    async saveData(key, value) {
        if (!this.isOnline) {
            console.warn(`[BD] Offline: guardando "${key}" en localStorage`);
            return false;
        }

        try {
            const response = await fetch(`${this.serverUrl}/api/data`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ key, value })
            });
            
            if (!response.ok) throw new Error('Error al guardar');
            console.log(`[BD] ✓ Guardado: ${key}`);
            return true;
        } catch (err) {
            console.error(`[BD] Error guardando ${key}:`, err);
            this.pendingChanges.push({ key, value });
            return false;
        }
    }

    // Sincronizar múltiples cambios
    async syncMultiple(updates) {
        if (!this.isOnline || this.isSyncing) {
            this.pendingChanges.push(...updates);
            return false;
        }

        this.isSyncing = true;
        try {
            const response = await fetch(`${this.serverUrl}/api/sync`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates)
            });
            
            if (!response.ok) throw new Error('Error en sincronización');
            this.pendingChanges = [];
            console.log('[BD] ✓ Sincronización completada');
            return true;
        } catch (err) {
            console.error('[BD] Error en sincronización:', err);
            this.pendingChanges.push(...updates);
            return false;
        } finally {
            this.isSyncing = false;
        }
    }

    // Crear respaldo
    async createBackup() {
        if (!this.isOnline) {
            console.warn('[BD] No hay conexión para respaldo');
            return null;
        }

        try {
            const response = await fetch(`${this.serverUrl}/api/backup`, {
                method: 'POST'
            });
            
            if (!response.ok) throw new Error('Error al crear respaldo');
            const result = await response.json();
            console.log('[BD] ✓ Respaldo creado');
            return result;
        } catch (err) {
            console.error('[BD] Error en respaldo:', err);
            return null;
        }
    }

    // Listar respaldos
    async listBackups() {
        if (!this.isOnline) return [];

        try {
            const response = await fetch(`${this.serverUrl}/api/backups`);
            if (!response.ok) throw new Error('Error al listar respaldos');
            return await response.json();
        } catch (err) {
            console.error('[BD] Error listando respaldos:', err);
            return [];
        }
    }

    // Restaurar respaldo
    async restoreBackup(backupId) {
        if (!this.isOnline) {
            console.warn('[BD] No hay conexión para restaurar');
            return false;
        }

        try {
            const response = await fetch(`${this.serverUrl}/api/restore/${backupId}`, {
                method: 'POST'
            });
            
            if (!response.ok) throw new Error('Error al restaurar');
            console.log('[BD] ✓ Respaldo restaurado');
            return true;
        } catch (err) {
            console.error('[BD] Error al restaurar:', err);
            return false;
        }
    }

    // Sincronizar cambios pendientes
    async syncPending() {
        if (this.pendingChanges.length > 0 && this.isOnline) {
            console.log(`[BD] Sincronizando ${this.pendingChanges.length} cambios pendientes...`);
            await this.syncMultiple(this.pendingChanges);
        }
    }

    // Habilitar sincronización automática
    enableAutoSync(intervalSeconds = 30) {
        this.syncInterval = setInterval(() => {
            this.syncPending();
        }, intervalSeconds * 1000);
        console.log('[BD] Sincronización automática habilitada');
    }

    // Deshabilitar sincronización automática
    disableAutoSync() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
            this.syncInterval = null;
            console.log('[BD] Sincronización automática deshabilitada');
        }
    }
}

// Instanciar globalmente
const syncService = new SyncService();
