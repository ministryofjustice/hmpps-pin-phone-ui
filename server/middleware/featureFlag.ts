import { Request, Response, NextFunction } from 'express'
import fliptClient from '../data/fliptClient'

const requireFeatureFlag = (flagKey: string) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    const client = await fliptClient()

    const enabled = await client.isEnabled(flagKey, req.user?.username || 'anonymous', {}, false)

    if (!enabled) {
      return res.redirect('/pin-phone')
    }

    return next()
  } catch (error) {
    return next(error)
  }
}

export default requireFeatureFlag
