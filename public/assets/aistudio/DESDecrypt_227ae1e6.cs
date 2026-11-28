using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Windows.Forms;

namespace STM8Burn;

public class DESDecrypt
{
	public static string Decrypt(string pToDecrypt, string sKey)
	{
		//IL_00b3: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			byte[] array = Convert.FromBase64String(pToDecrypt);
			using DESCryptoServiceProvider dESCryptoServiceProvider = new DESCryptoServiceProvider();
			dESCryptoServiceProvider.Key = Encoding.ASCII.GetBytes(sKey);
			dESCryptoServiceProvider.IV = Encoding.ASCII.GetBytes(sKey);
			MemoryStream memoryStream = new MemoryStream();
			using (CryptoStream cryptoStream = new CryptoStream(memoryStream, dESCryptoServiceProvider.CreateDecryptor(), CryptoStreamMode.Write))
			{
				cryptoStream.Write(array, 0, array.Length);
				cryptoStream.FlushFinalBlock();
				cryptoStream.Dispose();
			}
			string result = Encoding.UTF8.GetString(memoryStream.ToArray());
			memoryStream.Dispose();
			return result;
		}
		catch (Exception ex)
		{
			MessageBox.Show("转换失败，请检查文件完整性 " + ex.ToString());
			return null;
		}
	}
}
