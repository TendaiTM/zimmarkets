import ListingsPage from '@/components/Listings'
import { Suspense } from 'react'

const ListingsMainPage = () => {
  return (
    <Suspense fallback={<div>Loading listings...</div>}>
      <ListingsPage />
    </Suspense>
  )
}

export default ListingsMainPage