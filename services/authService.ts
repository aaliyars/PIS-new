import { User } from '../types';

const STORAGE_KEY_USERS = 'app_users';
const STORAGE_KEY_SESSION = 'app_session';

// Initialize with default admin if no users exist
const initializeUsers = () => {
  const users = localStorage.getItem(STORAGE_KEY_USERS);
  if (!users) {
    const defaultAdmin: User = {
      id: 'admin-001',
      username: 'admin',
      password: 'admin123', // In production, never store plain text passwords
      role: 'ADMIN',
      createdAt: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify([defaultAdmin]));
  }
};

export const authService = {
  init: () => {
    initializeUsers();
  },

  login: (username: string, password: string): User | null => {
    initializeUsers(); // Ensure users exist
    const usersStr = localStorage.getItem(STORAGE_KEY_USERS);
    const users: User[] = usersStr ? JSON.parse(usersStr) : [];
    
    const user = users.find(u => u.username === username && u.password === password);
    if (user) {
      // Return user without password
      const { password, ...safeUser } = user;
      localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(safeUser));
      return safeUser as User;
    }
    return null;
  },

  logout: () => {
    localStorage.removeItem(STORAGE_KEY_SESSION);
  },

  getCurrentUser: (): User | null => {
    const sessionStr = localStorage.getItem(STORAGE_KEY_SESSION);
    return sessionStr ? JSON.parse(sessionStr) : null;
  },

  getUsers: (): User[] => {
    const usersStr = localStorage.getItem(STORAGE_KEY_USERS);
    const users: User[] = usersStr ? JSON.parse(usersStr) : [];
    return users.map(({ password, ...u }) => u as User); // return safe users
  },

  createUser: (username: string, password: string, role: 'ADMIN' | 'USER'): User => {
    const usersStr = localStorage.getItem(STORAGE_KEY_USERS);
    const users: User[] = usersStr ? JSON.parse(usersStr) : [];

    if (users.some(u => u.username === username)) {
      throw new Error('Username already exists');
    }

    const newUser: User = {
      id: crypto.randomUUID(),
      username,
      password,
      role,
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
    
    const { password: p, ...safeUser } = newUser;
    return safeUser as User;
  },

  deleteUser: (id: string) => {
    const usersStr = localStorage.getItem(STORAGE_KEY_USERS);
    let users: User[] = usersStr ? JSON.parse(usersStr) : [];
    
    // Prevent deleting the last admin
    const userToDelete = users.find(u => u.id === id);
    if (userToDelete?.username === 'admin') {
      throw new Error("Cannot delete the default admin user.");
    }

    users = users.filter(u => u.id !== id);
    localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
  }
};
