import { createContext, useContext } from 'react';

export interface ListEditTarget {
  id: string;
  title: string;
}

export interface ListEditContextValue {
  canEdit: boolean;
  openEdit: (vn: ListEditTarget) => void;
}

const noop: ListEditContextValue = {
  canEdit: false,
  openEdit: () => {},
};

export const ListEditContext = createContext<ListEditContextValue>(noop);

export function useListEdit(): ListEditContextValue {
  return useContext(ListEditContext);
}
