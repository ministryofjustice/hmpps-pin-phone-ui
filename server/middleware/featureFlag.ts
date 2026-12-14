import { Request, Response, NextFunction } from 'express'
import createFliptClient from '../data/fliptClient'

const requireFeatureFlag = (flagKey: string) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    const client = await createFliptClient()

    const result = client.evaluateBoolean(flagKey, req.user?.username || 'anonymous', {})

    if (!result.enabled) {
      return res.redirect('/pin-phone')
    }

    return next()
  } catch (error) {
    return next(error)
  }
}

export default requireFeatureFlag
