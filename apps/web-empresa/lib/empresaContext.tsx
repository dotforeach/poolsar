'use client';
import { createContext, useContext, useState, ReactNode } from 'react';

interface EmpresaContextType {
  nombre: string;
  setNombre: (n: string) => void;
}

const EmpresaContext = createContext<EmpresaContextType>({
  nombre: '',
  setNombre: () => {},
});

export function EmpresaProvider({ children, inicial }: { children: ReactNode; inicial: string }) {
  const [nombre, setNombre] = useState(inicial);
  return (
    <EmpresaContext.Provider value={{ nombre, setNombre }}>
      {children}
    </EmpresaContext.Provider>
  );
}

export const useEmpresa = () => useContext(EmpresaContext);
